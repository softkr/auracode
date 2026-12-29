import { createHash } from 'node:crypto';

import type {
  LegacyMigrationCandidate,
  LegacyMigrationResult,
  LegacyMigrationService,
  MemoryFileStore,
  MemoryModelResult,
  MemoryOnboarding,
  MemoryStateRepository,
  MemoryV2Config,
  ModelGateway,
  ScopeMutationCoordinator,
} from '../contracts.js';
import { GLOBAL_SCOPE_KEY } from '../contracts.js';
import { estimateCaptureTokens } from '../contracts/token-estimate.js';
import {
  computeOutputDigest,
  renderSessionMirror,
  validateDocumentEnvelope,
} from './session-doc.js';

// ---------------------------------------------------------------------------
// Synthetic Session ID (§8.3)
// ---------------------------------------------------------------------------

/**
 * Derive a migration synthetic session ID that is safe for file names on
 * both macOS and Windows. Format: `legacy-` + base64url(sha256(agentName + '\0' + sourceFile))[0..22]
 *
 * This avoids `/`, `:`, `\` that would break path safety contracts.
 */
function deriveLegacySessionId(agentName: string, sourceFile: string): string {
  const hash = createHash('sha256')
    .update(`${agentName}\0${sourceFile}`, 'utf-8')
    .digest('base64url');
  // Take first 22 chars of base64url (≈16 bytes of entropy)
  return `legacy-${hash.slice(0, 22)}`;
}

/**
 * 메인 Agent의 이전 기억만 마이그레이션한다. main은 mavis의 과거 디렉터리 이름이며 두 곳 모두 있을 수 있다.
 * 사용자 프로필 `memory/user.md`는 설정의 “내 정보”이며 턴마다 `<user_profile>`로 주입되므로 마이그레이션하지 않는다.
 */
const PRIMARY_AGENT_NAMES = ['mavis', 'main'] as const;
/**
 * 마이그레이션 입력 한 조각의 바이트 상한. 이전 파일 하나는 maxSessionDocBytes(64KB)를 넘지 않는 문서 하나로만 옮길 수 있고,
 * 단일 출력에도 token 상한이 있다. 수백 KB의 MEMORY.md를 통째로 모델에 주면 내용을 지우거나 잘릴 수밖에 없다.
 * 상한을 넘는 파일은 제목 기준으로 조각내 조각마다 따로 마이그레이션한다. 조각 경계가 합성 세션 ID에 들어가므로, 이 값을 바꾸면 이미 조각낸 파일이 다시 마이그레이션된다.
 */
const LEGACY_PART_MAX_BYTES = 24 * 1024;

type MemoryFailureReason = Extract<LegacyMigrationResult, { status: 'deferred' }>['reason'];

export interface MemoryLegacyMigrationServiceDeps {
  readonly disableLegacyRecall: (agentName: string) => Promise<void>;
  readonly onboarding: Pick<
    MemoryOnboarding,
    | 'inspect'
    | 'markLegacySessionMigrated'
    | 'markLegacySessionAbandoned'
    | 'markLegacyRecallDisabled'
  >;
  readonly repository: MemoryStateRepository;
  readonly fileStore: MemoryFileStore;
  readonly modelGateway: ModelGateway;
  readonly scopeMutation: ScopeMutationCoordinator;
  readonly config: () => MemoryV2Config;
  readonly nowMs: () => number;
}

/** 마이그레이션 착지점은 항상 전역 범위이며, 문서 frontmatter에 출처 agent를 표기한다(§8.3). */
export class MemoryLegacyMigrationService implements LegacyMigrationService {
  constructor(private readonly deps: MemoryLegacyMigrationServiceDeps) {}

  async listPending(): Promise<readonly LegacyMigrationCandidate[]> {
    const { record } = await this.deps.onboarding.inspect();
    // 진행 필드가 없는 migrate 기록은 이전 버전 미리보기 흐름에서 온 것으로, 수락에 성공한 뒤에만 썼으므로 마이그레이션은 이미 끝났다.
    // 마무리 완료 등록은 모든 파일을 처리했다는 뜻이며, 이후에는 회차마다 이전 디렉터리를 읽지 않는다.
    if (
      record?.legacyChoice !== 'migrate' ||
      !record.migratedLegacySessionIds ||
      record.legacyRecallDisabled
    ) {
      return [];
    }
    // 마이그레이션을 선택한 뒤 사용자가 Reset했다: Reset은 곧 비우기이므로 남은 이전 기억은 옮기지 않는다.
    if (await this.resetSinceMigrationStarted(record.legacyMigrationResetEpoch)) return [];
    const handled = new Set([
      ...record.migratedLegacySessionIds,
      ...(record.abandonedLegacySessionIds ?? []),
    ]);
    const pending = (await this.readSources()).filter((source) => !handled.has(source.sessionId));
    // 마무리는 파일별 마이그레이션과 독립적이다: 설정 쓰기에 실패하거나 프로세스가 중단되면, 등록이 끝날 때까지 이후 회차마다 여기에서 재시도한다.
    if (pending.length === 0 && !record.legacyRecallDisabled) {
      await this.deps.disableLegacyRecall(PRIMARY_AGENT_NAMES[0]);
      this.deps.onboarding.markLegacyRecallDisabled();
    }
    return pending;
  }

  async abandon(candidate: LegacyMigrationCandidate): Promise<void> {
    this.deps.onboarding.markLegacySessionAbandoned(candidate.sessionId);
    await this.finish();
  }

  async migrate(candidate: LegacyMigrationCandidate): Promise<LegacyMigrationResult> {
    const config = this.deps.config();
    // 마이그레이션 회차 진행 중에 기억 쓰기가 꺼졌다: 더는 모델을 호출하거나 DB에 쓰지 않고, 다음에 깨어날 때 그때의 스위치에 따라 결정한다.
    if (!config.writeEnabled) return { status: 'stale-input' };
    const contract = await this.deps.modelGateway.resolveContract('migration');
    // 시대는 모델 호출 전에 고정한다: 호출 중에 Reset이 일어나면 제출은 stale-input으로 무효가 되며 Reset 전의 결과를 되쓰지 않는다.
    const { resetEpoch } = await this.deps.repository.ensureScope(GLOBAL_SCOPE_KEY);
    const input = {
      source: {
        sourceFile: candidate.sourceFile,
        content: candidate.content,
        userAuthored: candidate.userAuthored,
      },
      agentName: candidate.agentName,
      maxDocBytes: config.maxSessionDocBytes,
    };
    // 이전 파일은 사용자가 이미 정리한 지식이라 자르면 조용히 내용을 잃는다. 입력 예산을 넘는 파일은 통째로 건너뛰고 사실대로 보고한다.
    if (estimateCaptureTokens(JSON.stringify(input)) > contract.maxInputTokens) {
      return { status: 'deferred', reason: 'size-limit-exceeded' };
    }
    const modelResult = await this.deps.modelGateway.migrateLegacy({
      ...input,
      contractId: contract.contractId,
      signal: new AbortController().signal,
    });
    if (modelResult.status === 'stale-contract') return { status: 'stale-input' };
    if (modelResult.status !== 'ok')
      return { status: 'deferred', reason: failureReason(modelResult) };
    const envelope = validateDocumentEnvelope(
      modelResult.output.document,
      config.maxSessionDocBytes,
    );
    if (envelope.status === 'invalid') return { status: 'deferred', reason: envelope.reason };

    if (envelope.status === 'ok' && !(await this.commit(candidate, envelope.content, resetEpoch))) {
      return { status: 'stale-input' };
    }
    this.deps.onboarding.markLegacySessionMigrated(candidate.sessionId);
    await this.finish();
    return { status: envelope.status === 'ok' ? 'migrated' : 'empty' };
  }

  /**
   * 마지막 파일을 처리하면 즉시 마무리한다. 이전 회상 중지에 실패하면 다음 listPending이 보충하며,
   * 이미 성공한 마이그레이션이나 포기 등록을 실패로 기록하지 않는다.
   */
  private async finish(): Promise<void> {
    try {
      await this.listPending();
    } catch {
      // 다음 회차에 마무리를 재시도한다.
    }
  }

  /** 이전 버전 기록에는 시작 시대가 없으므로 Reset이 없었던 것으로 처리한다. */
  private async resetSinceMigrationStarted(startEpoch: number | undefined): Promise<boolean> {
    if (startEpoch === undefined) return false;
    const scope = await this.deps.repository.getScope(GLOBAL_SCOPE_KEY);
    return scope !== undefined && scope.resetEpoch !== startEpoch;
  }

  /** 메인 Agent의 이전 파일. 큰 파일은 이미 조각냈다. */
  private async readSources(): Promise<LegacyMigrationCandidate[]> {
    const sources: LegacyMigrationCandidate[] = [];
    for (const agentName of PRIMARY_AGENT_NAMES) {
      for (const file of await this.deps.fileStore.readLegacyAgentSources(agentName)) {
        sources.push(...candidatesOf(agentName, file.sourceFile, file.content));
      }
    }
    return sources;
  }

  /** 마이그레이션 문서는 정상 추출 문서와 구조가 같다: 단일 트랜잭션으로 제출한 뒤 미러를 구체화한다(§8.4). false는 제출 전에 범위가 바뀌었음을 뜻한다. */
  private async commit(
    candidate: LegacyMigrationCandidate,
    content: string,
    resetEpoch: number,
  ): Promise<boolean> {
    return this.deps.scopeMutation.withScopeMutation(GLOBAL_SCOPE_KEY, async () => {
      if (!this.deps.config().writeEnabled) return false;
      const previous = await this.deps.repository.getSessionState(
        GLOBAL_SCOPE_KEY,
        candidate.sessionId,
      );
      const now = this.deps.nowMs();
      const meta = {
        sessionId: candidate.sessionId,
        sourceRevision: candidate.sourceRevision,
        sourceDigest: candidate.sourceRevision,
        capturedAtMs: now,
        agentName: candidate.agentName,
        projectName: undefined,
        workspaceDir: undefined,
      };
      const mirror = renderSessionMirror(meta, content);
      const result = await this.deps.repository.commitCapture({
        ...meta,
        scopeKey: GLOBAL_SCOPE_KEY,
        expectedResetEpoch: resetEpoch,
        expectedSourceRevision: previous?.sourceRevision,
        sessionCreatedAtMs: now,
        captureContractId: 'legacy-migration',
        outputDigest: computeOutputDigest(mirror),
        content,
      });
      if (result === 'stale-input') return false;
      try {
        await this.deps.fileStore.writeSessionMemory(GLOBAL_SCOPE_KEY, candidate.sessionId, mirror);
      } catch {
        // 미러는 Reconciler가 보충 구체화한다(§6.4).
      }
      return true;
    });
  }
}

/** 이전 파일 하나에 대응하는 마이그레이션 대기 항목: 조각 상한을 넘지 않으면 통째로 한 항목, 넘으면 조각마다 한 항목이며 출처에 `#part-<번호>-of-<총수>`를 표기한다. */
function candidatesOf(
  agentName: string,
  sourceFile: string,
  content: string,
): LegacyMigrationCandidate[] {
  const parts = splitLegacyContent(content);
  if (parts.length <= 1) {
    // 작은 파일은 그대로 한 항목이다. 큰 파일에 조각이 하나만 남으면(나머지는 공백) 잘라 둔 이 조각을 써서 조각 상한을 넘지 않게 한다.
    return [candidateOf(agentName, sourceFile, parts[0] ?? content)];
  }
  return parts.map((part, index) =>
    candidateOf(agentName, `${sourceFile}#part-${index + 1}-of-${parts.length}`, part),
  );
}

/**
 * 제목 기준으로 조각낸다: 먼저 `#` / `##` 제목을 경계로 분절하고, 너무 긴 절은 빈 줄, 그다음 줄, 마지막으로 문자 단위로 나눈다.
 * 그런 다음 순서대로 담아 조각마다 LEGACY_PART_MAX_BYTES를 넘지 않게 한다. 각 조각은 원문을 그대로 보존하며 조각 앞뒤의 공백만 제거한다.
 */
function splitLegacyContent(content: string): string[] {
  if (utf8Bytes(content) <= LEGACY_PART_MAX_BYTES) return [content];
  const parts: string[] = [];
  let current = '';
  for (const unit of splitUnits(content, [/(?=^#{1,2}\s)/mu, /(?<=\n[ \t]*\n)/u, /(?<=\n)/u])) {
    if (current && utf8Bytes(current) + utf8Bytes(unit) > LEGACY_PART_MAX_BYTES) {
      parts.push(current);
      current = '';
    }
    current += unit;
  }
  if (current) parts.push(current);
  return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

function splitUnits(text: string, separators: readonly RegExp[]): string[] {
  if (utf8Bytes(text) <= LEGACY_PART_MAX_BYTES) return [text];
  const [separator, ...rest] = separators;
  if (!separator) return splitByBytes(text);
  return text.split(separator).flatMap((piece) => splitUnits(piece, rest));
}

/** 줄바꿈이 없어 자를 수 없는 긴 줄: 문자 단위로 담으며 멀티바이트 문자는 끊지 않는다. */
function splitByBytes(text: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const char of text) {
    if (current && utf8Bytes(current) + utf8Bytes(char) > LEGACY_PART_MAX_BYTES) {
      chunks.push(current);
      current = '';
    }
    current += char;
  }
  if (current) chunks.push(current);
  return chunks;
}

function utf8Bytes(value: string): number {
  return Buffer.byteLength(value, 'utf8');
}

function candidateOf(
  agentName: string,
  sourceFile: string,
  content: string,
): LegacyMigrationCandidate {
  return {
    sessionId: deriveLegacySessionId(agentName, sourceFile),
    sourceRevision: sha256(content),
    agentName,
    sourceFile,
    content,
    userAuthored: false,
  };
}

/** 속도 제한은 모델 서비스 환경 장애로 처리하며, Reconciler가 이번 묶음을 멈추고 횟수에 넣지 않는다. */
function failureReason(
  result: Exclude<MemoryModelResult<unknown>, { status: 'ok' | 'stale-contract' }>,
): MemoryFailureReason {
  return result.status === 'failed' ? result.reason : 'model-unavailable';
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf-8').digest('base64url');
}
