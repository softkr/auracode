/**
 * 정리 초안: 모델 서비스 장애(할당량, 잔액, 속도 제한, 과부하, 네트워크, 시간 초과)로 정리 한 회차가 중단되면 작업 디렉터리와
 * 이번 회차의 고정 입력을 남기고, 다음에 깨어날 때 초안을 이어서 편집해 회차 전체를 다시 하지 않는다(§5.6 이어 실행).
 *
 * 초안은 이번 회차 시작 시점의 입력을 고정한다. 이후에 새로 추출한 세션, 새로 생긴 note, 사용 순서 변화는 이어 실행에 영향을 주지 않는다: 이어 실행은
 * 고정된 입력으로 발행하고 이 변화들은 다음 증분 정리가 보충한다. 다음의 경우에는 초안이 무효가 되고 다음에 처음부터 정리한다: Reset과 망각,
 * 제외, 삭제, 보존 정리 같은 거버넌스 변경(초안을 발행하면 삭제한 내용이 되살아난다), 정리 계약 변화(Prompt나
 * 정리 설정), 발행된 산출물이 수정됨(「## 기억 요청」 줄만 늘어난 경우는 제외), 이어 실행 횟수나 보존 기간이 상한에 도달.
 */
import type { LLMMetricErrorKind } from '@mavis/shared/llm-error-classifier';

import type {
  BaselineFile,
  ConsolidationEditOutputV1,
  MemoryFileStore,
  MemoryModelResult,
  MemoryScopeRow,
  MemoryStateRepository,
  ScopeKey,
  SessionStateRow,
} from '../../contracts.js';
import { MEMORY_SUMMARY_FILE } from '../../contracts.js';
import type { MemoryDiagnosticRecorder } from '../../contracts/diagnostics.js';
import { addedSummaryRequestLines } from '../artifact-edit.js';
import type { ConsolidationJob, ContentChanges } from './artifacts.js';

/** 초안 기록의 형식 버전. 필드 의미가 바뀌면 올리며 이전 버전 초안은 바로 버린다. */
const CHECKPOINT_VERSION = 1;
/** 같은 초안을 이어 실행하는 최대 횟수. 이어 실행 중에 초안이 전혀 바뀌지 않은 경우(예: 할당량 미회복)는 세지 않는다. */
const MAX_CHECKPOINT_RESUMES = 5;
/** 초안의 최장 보존 시간. 주 단위로 초기화되는 할당량을 포괄한다. */
const MAX_CHECKPOINT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 초안을 남길 수 있는 모델 오류 종류: 모델 호출 자체의 재시도를 다 쓰고도 실패한 환경 장애. 인증 실패, 모델 없음,
 * 취소는 포함하지 않는다. 초안을 남겨도 회복을 기다릴 수 없다.
 */
const RESUMABLE_ERROR_KINDS: ReadonlySet<LLMMetricErrorKind> = new Set<LLMMetricErrorKind>([
  'usage_limit',
  'credits_exhausted',
  'overloaded',
  'server_error',
  'network',
  'timeout',
]);

/** 정리 한 회차의 고정 입력과 실행 매개변수. 첫 실행은 rebuild가 만들고, 이어 실행은 초안 기록에서 읽어 오며, 발행도 이것을 기준으로 한다. */
export interface FrozenConsolidationRound {
  readonly job: ConsolidationJob;
  readonly inputDigest: string;
  /** 이번 회차 시작 시점의 거버넌스 버전. 이어 실행과 발행 전에 검증하며 바뀌면 무효다. */
  readonly governanceRevision: number;
  readonly mode: 'INIT' | 'INCREMENTAL';
  readonly changes: ContentChanges;
  readonly protectedLines: ReadonlySet<string>;
  /** 이번 회차 밖의 출처. keptSources 참고. */
  readonly kept: readonly SessionStateRow[];
  /** 작업 디렉터리의 초기 MEMORY.md. INIT이 이번 회차 밖 출처의 항목을 보충할 때 여기에서 가져온다. */
  readonly initialIndex: string;
  /** 이번 회차 시작 시점의 디스크 발행 산출물. 이어 실행과 발행 전에 수정되지 않았는지 검증한다. */
  readonly publishedIndex: string | undefined;
  readonly publishedSummary: string | undefined;
  /** 처음 고정한 시각. 이어 실행해도 바꾸지 않으며 보존 기간 판단에 쓴다. */
  readonly frozenAtMs: number;
  /** 상한에 이미 산입한 이어 실행 횟수. */
  readonly resumeCount: number;
}

/** 조정 회차마다 읽는 작은 기록: 초안 무효 판단에 필요한 필드만 담는다. */
interface CheckpointMeta {
  readonly version: number;
  readonly frozenAtMs: number;
  readonly resumeCount: number;
  readonly resetEpoch: number;
  readonly governanceRevision: number;
  readonly contractId: string;
}

const NUMERIC_META_FIELDS = [
  'frozenAtMs',
  'resumeCount',
  'resetEpoch',
  'governanceRevision',
] as const satisfies readonly (keyof CheckpointMeta)[];

export type CheckpointDiscardReason =
  | 'invalid'
  | 'reset'
  | 'governance'
  | 'resume-limit'
  | 'expired'
  | 'contract'
  | 'artifacts-changed'
  | 'write-disabled';

/**
 * 이번 실패로 초안을 남겨 이어 실행할 수 있는지 여부: 속도 제한, 또는 할당량, 잔액, 과부하, 5xx, 네트워크, 시간 초과 같은 환경 장애와 이번 회차 자체의
 * 1시간 시한 만료. 요청 예산 소진, 인증 실패, 취소, 계약 변화, 그 밖의 실패는 남기지 않는다.
 */
export function isResumableFailure(
  result: MemoryModelResult<ConsolidationEditOutputV1>,
  timedOut: boolean,
): boolean {
  if (result.status === 'rate-limited') return true;
  if (result.status !== 'failed' || result.reason === 'agent-limit-exceeded') return false;
  if (timedOut) return true;
  return (
    result.reason === 'model-unavailable' &&
    result.errorKind !== undefined &&
    RESUMABLE_ERROR_KINDS.has(result.errorKind)
  );
}

/** 현재 디스크 산출물과 기준선. 고정 후에 수정되었는지 검증하는 데 쓴다. */
export interface PublishedState {
  readonly index: string | undefined;
  readonly summary: string | undefined;
  readonly baseline: readonly BaselineFile[];
}

/**
 * 고정 후에 생긴 발행 산출물과 기준선의 변화. 요약에 「## 기억 요청」 줄만 늘었으면(note를 저장할 때 프로그램이 직접 씀)
 * 그 줄들을 반환해 발행할 때 초안에 보충한다. 색인, 그 밖의 기준선, 요약의 다른 곳에 변화가 있으면 undefined를 반환하고 초안은 무효가 되어,
 * 사용자의 직접 수정이나 거버넌스 직접 편집을 덮어쓰지 않는다.
 */
export function publishedDrift(
  round: FrozenConsolidationRound,
  current: PublishedState,
): readonly string[] | undefined {
  if (current.index !== round.publishedIndex) return undefined;
  if (baselineKey(round.job.baseline) !== baselineKey(current.baseline)) return undefined;
  const baselineLines = summaryDrift(summaryOf(round.job.baseline), summaryOf(current.baseline));
  if (baselineLines === undefined) return undefined;
  return summaryDrift(round.publishedSummary, current.summary);
}

function summaryDrift(
  before: string | undefined,
  after: string | undefined,
): readonly string[] | undefined {
  if (before === after) return [];
  if (before === undefined || after === undefined) return undefined;
  return addedSummaryRequestLines(before, after);
}

function summaryOf(baseline: readonly BaselineFile[]): string | undefined {
  return baseline.find((file) => file.fileName === MEMORY_SUMMARY_FILE)?.content;
}

/** 요약을 제외한 기준선 내용. 요약은 요청 줄 기준으로 따로 비교한다. */
function baselineKey(baseline: readonly BaselineFile[]): string {
  return JSON.stringify(
    baseline
      .filter((file) => file.fileName !== MEMORY_SUMMARY_FILE)
      .map((file) => JSON.stringify([file.fileName, file.content]))
      .sort(),
  );
}

function staleReason(
  meta: CheckpointMeta,
  scope: MemoryScopeRow | undefined,
  nowMs: number,
): CheckpointDiscardReason | undefined {
  if (!scope || scope.resetEpoch !== meta.resetEpoch) return 'reset';
  if (scope.governanceRevision !== meta.governanceRevision) return 'governance';
  if (meta.resumeCount >= MAX_CHECKPOINT_RESUMES) return 'resume-limit';
  if (nowMs - meta.frozenAtMs > MAX_CHECKPOINT_AGE_MS) return 'expired';
  return undefined;
}

function decodeMeta(text: string | undefined): CheckpointMeta | undefined {
  if (text === undefined) return undefined;
  try {
    const value = JSON.parse(text) as Partial<CheckpointMeta> | null;
    if (value?.version !== CHECKPOINT_VERSION || typeof value.contractId !== 'string')
      return undefined;
    return NUMERIC_META_FIELDS.every((field) => Number.isSafeInteger(value[field]))
      ? (value as CheckpointMeta)
      : undefined;
  } catch {
    return undefined;
  }
}

type StoredRound = Omit<
  FrozenConsolidationRound,
  'protectedLines' | 'frozenAtMs' | 'resumeCount' | 'governanceRevision'
> & { readonly protectedLines: readonly string[] };

function decodePayload(
  text: string | undefined,
  meta: CheckpointMeta,
): FrozenConsolidationRound | undefined {
  if (text === undefined) return undefined;
  try {
    const value = JSON.parse(text) as Partial<StoredRound> | null;
    if (
      typeof value?.inputDigest !== 'string' ||
      typeof value.job !== 'object' ||
      !Array.isArray(value.protectedLines)
    )
      return undefined;
    const stored = value as StoredRound;
    return {
      ...stored,
      protectedLines: new Set(stored.protectedLines),
      frozenAtMs: meta.frozenAtMs,
      resumeCount: meta.resumeCount,
      governanceRevision: meta.governanceRevision,
    };
  } catch {
    return undefined;
  }
}

function encode(round: FrozenConsolidationRound): { meta: string; payload: string } {
  const meta: CheckpointMeta = {
    version: CHECKPOINT_VERSION,
    frozenAtMs: round.frozenAtMs,
    resumeCount: round.resumeCount,
    resetEpoch: round.job.resetEpoch,
    governanceRevision: round.governanceRevision,
    contractId: round.job.contract.contractId,
  };
  const payload: StoredRound = {
    job: round.job,
    inputDigest: round.inputDigest,
    mode: round.mode,
    changes: round.changes,
    protectedLines: [...round.protectedLines],
    kept: round.kept,
    initialIndex: round.initialIndex,
    publishedIndex: round.publishedIndex,
    publishedSummary: round.publishedSummary,
  };
  return { meta: JSON.stringify(meta), payload: JSON.stringify(payload) };
}

export interface ConsolidationCheckpointsDeps {
  readonly fileStore: MemoryFileStore;
  readonly repository: Pick<MemoryStateRepository, 'getScope' | 'listBaselineFiles'>;
  readonly diagnostics?: MemoryDiagnosticRecorder;
  readonly nowMs: () => number;
}

/** 초안의 저장, 읽기, 꺼내기, 정리. 판단 규칙은 이 파일 첫머리 참고. */
export class ConsolidationCheckpoints {
  constructor(private readonly deps: ConsolidationCheckpointsDeps) {}

  async has(scopeKey: ScopeKey): Promise<boolean> {
    return (await this.deps.fileStore.readConsolidationCheckpoint(scopeKey, 'meta')) !== undefined;
  }

  /**
   * 초안을 저장하며 작업 디렉터리도 함께 옮긴다. 저장에 실패하면 false를 반환하고, 호출자는 평소대로 작업 디렉터리를 삭제해 다음에 처음부터 정리한다.
   */
  async save(
    round: FrozenConsolidationRound,
    workDir: string,
    failure: { readonly reason: string; readonly errorKind?: LLMMetricErrorKind },
  ): Promise<boolean> {
    const scopeKey = round.job.scopeKey;
    try {
      await this.deps.fileStore.saveConsolidationCheckpoint(scopeKey, workDir, encode(round));
    } catch (error) {
      this.event('consolidation.checkpoint-save-failed', { scopeKey, error: String(error) });
      return false;
    }
    this.event('consolidation.checkpoint-saved', {
      scopeKey,
      ...failure,
      frozenAtMs: round.frozenAtMs,
      resumeCount: round.resumeCount,
    });
    return true;
  }

  /** 이어 실행할 수 있는 초안을 읽는다. 이미 무효이거나 읽을 수 없는 초안은 그 자리에서 삭제하고 undefined를 반환한다. */
  async load(
    scope: MemoryScopeRow,
    contractId: string,
  ): Promise<FrozenConsolidationRound | undefined> {
    const { fileStore } = this.deps;
    const meta = decodeMeta(await fileStore.readConsolidationCheckpoint(scope.scopeKey, 'meta'));
    if (!meta) return this.discard(scope.scopeKey, 'invalid');
    const stale =
      staleReason(meta, scope, this.deps.nowMs()) ??
      (meta.contractId === contractId ? undefined : 'contract');
    if (stale) return this.discard(scope.scopeKey, stale);
    const round = decodePayload(
      await fileStore.readConsolidationCheckpoint(scope.scopeKey, 'payload'),
      meta,
    );
    if (!round) return this.discard(scope.scopeKey, 'invalid');
    if (publishedDrift(round, await this.published(scope.scopeKey)) === undefined)
      return this.discard(scope.scopeKey, 'artifacts-changed');
    return round;
  }

  /** 초안의 작업 디렉터리를 꺼내 이어 실행한다. 초안 기록은 바로 삭제한다. */
  take(scopeKey: ScopeKey): Promise<string> {
    return this.deps.fileStore.takeConsolidationCheckpoint(scopeKey);
  }

  async published(scopeKey: ScopeKey): Promise<PublishedState> {
    return {
      index: await this.deps.fileStore.readMemoryIndex(scopeKey),
      summary: await this.deps.fileStore.readMemorySummary(scopeKey),
      baseline: await this.deps.repository.listBaselineFiles(scopeKey),
    };
  }

  /** 이미 무효인 초안을 삭제한다. 신원 기록만 읽고 모델은 호출하지 않으며, scope 하나의 오류가 나머지에 영향을 주지 않는다. */
  async dropStale(): Promise<void> {
    for (const scopeKey of await this.deps.fileStore.listConsolidationCheckpoints()) {
      try {
        const meta = decodeMeta(
          await this.deps.fileStore.readConsolidationCheckpoint(scopeKey, 'meta'),
        );
        const reason = meta
          ? staleReason(meta, await this.deps.repository.getScope(scopeKey), this.deps.nowMs())
          : 'invalid';
        if (reason) await this.discard(scopeKey, reason);
      } catch (error) {
        this.event('consolidation.checkpoint-cleanup-failed', { scopeKey, error: String(error) });
      }
    }
  }

  /** 무효 여부와 관계없이 모든 초안을 삭제한다. scope 하나의 오류가 나머지에 영향을 주지 않는다. */
  async dropAll(reason: CheckpointDiscardReason): Promise<void> {
    for (const scopeKey of await this.deps.fileStore.listConsolidationCheckpoints()) {
      try {
        await this.discard(scopeKey, reason);
      } catch (error) {
        this.event('consolidation.checkpoint-cleanup-failed', { scopeKey, error: String(error) });
      }
    }
  }

  /** 무효 처리 한 번을 기록한다. 초안을 이미 꺼냈으면 이벤트만 남긴다. */
  discarded(scopeKey: ScopeKey, reason: CheckpointDiscardReason): void {
    this.event('consolidation.checkpoint-discarded', { scopeKey, reason });
  }

  private async discard(scopeKey: ScopeKey, reason: CheckpointDiscardReason): Promise<undefined> {
    await this.deps.fileStore.deleteConsolidationCheckpoint(scopeKey);
    this.discarded(scopeKey, reason);
    return undefined;
  }

  private event(event: string, payload: unknown): void {
    this.deps.diagnostics?.event(event, payload);
  }
}
