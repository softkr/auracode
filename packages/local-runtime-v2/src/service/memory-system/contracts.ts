import type { MemoryExecutionQuery, MemoryExecutionRecorder } from './execution/contracts.js';
import type { MemoryDiagnosticRecorder } from './contracts/diagnostics.js';
import type {
  MemoryFileSearchInput,
  MemoryFileSearchOutput,
  MemoryFileReadInput,
  MemoryFileReadOutput,
  MemoryFileResult,
  MemoryNoteOutput,
  MemoryToolInput,
  MemoryToolOutput,
} from './contracts/file-contracts.js';
import type { MemoryV2Config as AppMemoryV2Config } from '@mavis/config';
import type { MemoryFailureReason } from './contracts/errors.js';
import type { ConsolidationWorkdirStore } from './contracts/workdir-contracts.js';
import type {
  ScopeKey,
  MemoryScopeRow,
  SessionStateRow,
  CaptureAttemptRow,
  CaptureCommitInput,
  RecordCaptureFailureInput,
  ApplyContentEditInput,
  SelectionInput,
  BaselineFile,
  ConsolidationCommitInput,
  ResetScopeInput,
  ResetScopeRow,
  ExcludeSessionInput,
  DeleteSessionInput,
  RecordUsageInput,
  RecordUsageRow,
  ListExpiredSessionCandidatesInput,
  ExpiredSessionCandidate,
  PruneExpiredInput,
  PruneExpiredRow,
  ReconciliationWork,
  UpdateBaselineSummaryInput,
} from './contracts/storage-contracts.js';
import type { AppDb } from '../../infra/db/client.js';
import type {
  CaptureModelInputV1,
  CaptureModelOutputV1,
  ConsolidationEditInputV1,
  ConsolidationEditOutputV1,
  LegacyMigrationModelInputV1,
  MemoryHistorySnapshotV1,
  MemoryModelResult,
  ResolvedModelContract,
} from './contracts/model-contracts.js';

export type {
  MemoryFileSearchInput,
  MemoryFileSearchOutput,
  MemoryFileReadInput,
  MemoryFileReadOutput,
  MemoryFileResult,
  MemoryToolInput,
  MemoryToolOutput,
} from './contracts/file-contracts.js';

export { MEMORY_SUMMARY_FILE } from './contracts/storage-contracts.js';

export type {
  ScopeKey,
  MemoryScopeRow,
  SessionStateRow,
  CaptureAttemptRow,
  CaptureCommitInput,
  RecordCaptureFailureInput,
  ApplyContentEditInput,
  SelectionInput,
  BaselineFile,
  ConsolidationCommitInput,
  ResetScopeInput,
  ResetScopeRow,
  ExcludeSessionInput,
  DeleteSessionInput,
  RecordUsageInput,
  RecordUsageRow,
  ListExpiredSessionCandidatesInput,
  ExpiredSessionCandidate,
  PruneExpiredInput,
  PruneExpiredRow,
  ReconciliationWork,
  UpdateBaselineSummaryInput,
} from './contracts/storage-contracts.js';
export type {
  CaptureModelInputV1,
  CaptureModelOutputV1,
  ConsolidationEditInputV1,
  ConsolidationEditOutputV1,
  LegacyMigrationModelInputV1,
  MemoryHistoryEventV1,
  MemoryHistorySnapshotV1,
  MemoryModelResult,
  ResolvedModelContract,
} from './contracts/model-contracts.js';
/**
 * Memory V2 공유 계약.
 *
 * 유일한 사실 원천은 `.harness/docs/specs/memory-v2-design.md`의 §2.2-§2.5, §5.2-§5.14,
 * §5.16, §5.17, §10이다. 이 파일은 해당 장들을 조항별로 옮긴 것이며 문서 밖의 의미를 도입하지 않는다.
 * 모든 구현 모듈은 이 파일에만 의존한다. 계약을 조정하려면 설계 문서를 먼저 고친 뒤 여기에 반영해야 한다.
 *
 * §5.15 MemoryApplication은 포함하지 않는다. thrift-gen이 생성한 Desktop 요청/응답 타입에 의존하는데,
 * IDL이 이 저장소에 없어 desktop-service-idl-first 저장소 간 절차를 따로 거쳐야 한다.
 */

// ---------------------------------------------------------------------------
// 2.2 범위
// ---------------------------------------------------------------------------
/**
 * 전역 범위의 고정 식별자(§2.2). 로컬 데스크톱은 단일 사용자이며, 기억은 특정 Agent나 Project가 아니라 사용자에게 속한다.
 * Agent, Project 이름과 작업 디렉터리는 기억 산출물 안의 내용 표기로 격하한다.
 * ScopeKey 타입과 디렉터리 계층을 남기는 것은 나중에 다시 분할할 자리를 마련해 두기 위해서다.
 */
export const GLOBAL_SCOPE_KEY = 'global' as ScopeKey;

// ---------------------------------------------------------------------------
// 2.3 설정과 트리거 문턱
// ---------------------------------------------------------------------------
/** Memory V2의 실행 시 스위치와 용량 상한. 기본값과 근거는 설계 §2.3 참고. */
export interface MemoryV2Config extends AppMemoryV2Config {
  /** 총 스위치가 켜져 있고 V2를 선택함. 기능 권한은 프로덕션 설정 진입점에서 합성한다. */
  readonly active: boolean;
}

// ---------------------------------------------------------------------------
// 2.4 History와 추출 결정성
// ---------------------------------------------------------------------------
// 정규화한 History 스냅샷과 모델 작업 입출력은 `model-contracts.ts`를 참고하며, 이 파일에서 일괄 re-export한다.

// ---------------------------------------------------------------------------
// 5.2 AccessPolicy
// ---------------------------------------------------------------------------
/** 범위 해석 결과. 전역 단일 범위에서는 항상 해석할 수 있고, 실패는 요청 세션 자체를 읽을 수 없는 경우뿐이다. */
export type MemoryScopeResolution =
  | {
      /** 요청 세션이 존재하고 컨텍스트를 읽을 수 있음을 뜻하며, scopeKey는 항상 GLOBAL_SCOPE_KEY다. */
      readonly status: 'resolved';
      /** 전역 범위 상수. 영속 행을 읽을 때는 Repository가 검증한 뒤 같은 브랜드를 복원한다. */
      readonly scopeKey: ScopeKey;
      /** 기억 산출물의 frontmatter와 출처 표기에 쓰는 메타데이터(§2.2, §6.2). 하나라도 없으면 미표기로 처리한다. */
      readonly annotations: {
        readonly agentName?: string;
        readonly projectName?: string;
        readonly workspaceDir?: string;
      };
    }
  | {
      /** 요청 세션이 없거나 컨텍스트를 읽을 수 없음. 호출자는 기억 없이 계속하고, 관리 인터페이스는 같은 코드를 반환한다. */
      readonly status: 'scope-unresolved';
    };

/** 세 가지 능력을 각각 판정한 결과. 하나라도 false면 reasons에 해당 원인이 하나 이상 들어 있다. */
export interface MemoryAccessDecision {
  /** 해당 세션에 capture와 이후 consolidation을 실행해도 되는지 여부. */
  readonly canGenerate: boolean;
  /** 요약을 주입하고 세 가지 Memory 도구를 열어도 되는지 여부. */
  readonly canRecall: boolean;
  /** Desktop 관리 작업(목록 읽기, 망각, Reset, 마이그레이션)을 허용하는지 여부. */
  readonly canManage: boolean;
  /** 통과하지 못한 모든 판정 항목. 검사 순서대로 나열하며 Desktop 표시와 지표 라벨에 쓴다. */
  readonly reasons: readonly MemoryAccessReason[];
}

/** 안정적인 거부 원인. 새 항목은 추가만 하고 이전 값을 재사용하지 않는다. */
export type MemoryAccessReason =
  | 'generation-disabled'
  | 'recall-disabled'
  | 'scope-unresolved'
  | 'external-context-excluded'
  | 'session-deleted'
  | 'pre-reset-epoch'
  | 'session-not-root';

/**
 * 범위 해석과 권한 판정. 순수 함수로 I/O와 가변 상태가 없으며, 동기 반환하고 const 싱글턴으로 내보낸다.
 * 모든 입력은 호출자가 준비한다. 이 port는 DB와 파일을 읽지 않고 SessionSystem을 호출하지 않는다.
 */
export interface AccessPolicy {
  /** 세션 컨텍스트로 해석 결과를 만든다. 컨텍스트를 읽을 수 있으면 전역 scopeKey와 표기 메타데이터를 반환한다. */
  resolve(input: {
    /** 세션 컨텍스트를 읽었는지 여부. false면 곧 scope-unresolved다. */
    readonly contextAvailable: boolean;
    /** 런타임이 해석한 Agent 신원. 없어도 표기에만 영향을 주고 해석에는 영향이 없다. */
    readonly agentName: string | undefined;
    /** SessionSystem이 반환한 Project 이름. 없으면 미표기로 처리한다. */
    readonly projectName: string | undefined;
    /** 세션 작업 디렉터리. 없으면 미표기로 처리한다. */
    readonly workspaceDir: string | undefined;
  }): MemoryScopeResolution;

  /** 세 가지 능력을 판정한다. 호출자는 resolve를 마친 상태여야 한다. 해석되지 않았으면 이 메서드를 호출하지 않고 곧바로 scope-unresolved로 처리한다. */
  evaluate(input: {
    /** §2.3의 전역 스위치와 상한 스냅샷. */
    readonly config: MemoryV2Config;
    /** 대상 세션의 제외 상태. 제외되지 않았으면 undefined. */
    readonly exclusionReason: string | undefined;
    /** 사용자 최상위 대화 신원. branch와 과거 root를 호환하며 과거 추출 문턱과 무관하다. */
    readonly rootConversation: boolean;
    /** 세션 생성 시각. resetAtMs와 비교해 현재 기억 시대에 속하는지 판단한다. */
    readonly sessionCreatedAtMs: number;
    /** 전역 scope의 현재 reset_at_ms. */
    readonly resetAtMs: number;
  }): MemoryAccessDecision;
}

// ---------------------------------------------------------------------------
// 5.3 SessionMemorySource
// ---------------------------------------------------------------------------
/**
 * SessionSystem 세션 데이터의 읽기 전용 래퍼. 빠른 선별, 정규화, 민감정보 제거를 담당한다.
 * 영속화하지 않고 SessionSystem에 되쓰지 않는다.
 */
export interface SessionMemorySource {
  /** 세션의 신원, 표기, 정책 컨텍스트를 읽어 AccessPolicy의 해석과 판정에 제공한다. 메시지 내용은 읽지 않는다. */
  readContext(sessionId: string): Promise<SessionMemoryContextResult>;

  /**
   * §2.4에 따라 정규화, 민감정보 제거 후 token 예산 안으로 잘라낸 History 스냅샷을 읽는다.
   * `ineligible`은 실제 사용자 입력, 완전한 Turn, 100 token 빠른 선별을 통과하지 못했음을 뜻한다.
   * `invalid`는 세션은 있지만 내용을 정규화할 수 없음(잘못된 Unicode, 이벤트 순번 충돌)을 뜻하며,
   * 호출자는 §10의 입력 민감정보 제거 실패 경로로 처리하고 같은 revision을 재시도하지 않는다.
   */
  readHistory(input: {
    readonly sessionId: string;
    /** 이번 추출의 token 예산. config.maxCaptureInputTokens에서 가져온다. */
    readonly maxInputTokens: number;
  }): Promise<
    | { readonly status: 'found'; readonly snapshot: MemoryHistorySnapshotV1 }
    | { readonly status: 'not-found' | 'invalid' | 'ineligible' }
  >;

  /** 현재 리비전 번호만 가져온다. 제출 전 조건 검증에 쓰며, revision 비교를 위해 전체 History를 읽지 않는다. */
  currentRevision(sessionId: string): Promise<string | 'not-found'>;

  /** Turn 깨우기의 조정 회차가 과거 세션을 조회한다. 메타데이터를 먼저 거른 뒤 History를 읽는다(§5.3). */
  listCaptureCandidates(input: {
    /** 생성 시각이 이 값보다 확실히 작은 세션만 반환한다. 트리거 Turn의 신뢰할 수 있는 시작 시각에서 온다. */
    readonly createdBeforeMs: number;
    /** 트리거 세션 집합. 메타데이터 필터 단계에서 제외한다. */
    readonly excludeSessionIds: readonly string[];
    /** 유휴 판정 임계값. config.eligibleSessionIdleMs에서 가져온다. */
    readonly idleForMs: number;
    /** 후보 나이 창(일). config.eligibleSessionMaxAgeDays에서 가져오며, updatedAtMs가 창을 벗어난 세션은 반환하지 않는다. */
    readonly maxAgeDays: number;
    /** 한 번에 반환하는 상한. 조정 한 회차가 끝없이 늘어나는 것을 막는다. */
    readonly limit: number;
    /** 이전 묶음이 반환한 nextCursor. 첫 묶음에서는 생략한다. */
    readonly cursor?: string;
  }): Promise<{
    /** `updatedAtMs` 오름차순, `sessionId` 오름차순으로 반환한다. 정렬은 안정적이며 호출 시각과 무관하다. */
    readonly candidates: readonly SessionCaptureCandidate[];
    /** 후보가 더 있을 때 반환한다. undefined면 이번 회차의 후보를 모두 가져왔다는 뜻이다. */
    readonly nextCursor?: string;
  }>;
}

// ---------------------------------------------------------------------------
// 5.4 ModelGateway
// ---------------------------------------------------------------------------
/**
 * 단발 호출과 내부 정리 agent를 포함한 모든 모델 실행의 단일 출구. 반환값이나 산출물은 모두 호출자가
 * 봉투 검증, 민감정보 제거, 상한 검증을 거친 뒤에만 디스크에 쓸 수 있다. 모델에는 제출 권한이 없다.
 * 단발 호출은 DB와 파일에 접근하지 않는다. consolidateInPlace는 호출자가 지정한 작업 디렉터리만 읽고 쓸 수 있다.
 */
export interface ModelGateway {
  /** 현재 적용 중인 모델 계약을 해석한다. contractId는 digest 계산에 참여하며, 바뀌면 재추출이나 재구축이 일어난다. */
  resolveContract(kind: 'capture' | 'consolidation' | 'migration'): Promise<ResolvedModelContract>;

  /** 단일 Session 추출. 세션 기억 문서 후보를 반환한다. */
  capture(input: CaptureModelInputV1): Promise<MemoryModelResult<CaptureModelOutputV1>>;

  /**
   * 선택 집합 정리(INIT / INCREMENTAL): 작업 디렉터리 안에서 내부 정리 agent가 산출물 사본을 편집하게 한다(§5.6).
   * gateway는 agent 세션의 생성, 제한된 도구 모음(작업 디렉터리 안 읽기/쓰기만, 기억 도구와 네트워크 없음), 회수를 담당한다.
   * agent가 끝났다고 결과가 수용된 것은 아니며, 호출자가 작업 디렉터리를 다시 읽어 봉투 검증을 한 뒤에야 교체를 결정한다.
   * gateway는 턴 수와 1시간 벽시계 상한을 적용하며 누적 token은 사용량 기록에만 쓴다.
   * 한도를 넘으면 `agent-limit-exceeded`로 실패하고 호출자가 작업 디렉터리를 버린다. 도구 결과는 64 KiB 단위로 나눈다.
   */
  consolidateInPlace(
    input: ConsolidationEditInputV1,
  ): Promise<MemoryModelResult<ConsolidationEditOutputV1>>;

  /** 이전 기억의 일회성 마이그레이션. 이전 파일 하나를 capture와 같은 문서 봉투로 추출한다. */
  migrateLegacy(
    input: LegacyMigrationModelInputV1,
  ): Promise<MemoryModelResult<CaptureModelOutputV1>>;
}

// ---------------------------------------------------------------------------
// 5.5 CaptureService
// ---------------------------------------------------------------------------
/**
 * 단일 Session 추출의 결과. `updated`만 문서와 상태 행을 전진시킨다. `stale-input`은
 * 제출 전에 세션이 다시 갱신된 경우이며, 사실 계층은 원래 값을 유지하고 새 회차가 현재 History로 다시 추출한다.
 */
export type CaptureResult =
  /** 문서와 상태 행이 같은 트랜잭션으로 제출되었다. `outputDigest`는 호출자가 선택 집합의 변화를 판단하는 데 쓴다. */
  | {
      /** 이번 추출의 문서와 상태 수위가 같은 AppDb 트랜잭션으로 제출되었으며, 미러는 구체화되었거나 구체화를 기다리는 중임을 뜻한다. */
      readonly status: 'updated';
      /** 이번에 성공적으로 처리한 Session. */
      readonly sessionId: string;
      /** §6.2에 따라 구체화한 미러 내용 지문. 정리 입력 지문 계산에 참여한다. */
      readonly outputDigest: string;
      /** 이번에 비어 있지 않은 문서를 만들었는지 여부. false는 정상적인 빈 결과이며 해당 Session은 선택 집합에 들어가지 않는다. */
      readonly hasContent: boolean;
    }
  /**
   * 세 가지 모두 오류가 아니며 호출자는 어느 것도 재시도하지 않는다.
   * `unchanged`  — source digest와 계약 버전이 모두 변하지 않아 다시 추출할 필요가 없다.
   * `ineligible` — §2.3 자격을 통과하지 못했다(활성 상태, reset_at_ms 이전, 제외됨, 루트 작업이 아님 등).
   * `stale-input`— 제출 시점에 sourceRevision이 이미 바뀌었다. 세션이 다시 갱신되었으므로 새 회차가 처리한다.
   */
  | {
      /** 구체적인 의미는 이 유니언 타입 위의 설명 참고. stale-input은 상태 행과 문서를 전진시키지 않는다. */
      readonly status: 'unchanged' | 'ineligible' | 'stale-input';
    }
  /**
   * 복구 가능한 장애. Reconciler가 실패 장부 테이블에 해당 (session, sourceRevision)의 시도를 한 번 기록하고
   * 영속 백오프 시각을 쓴다(§2.3, §6.1). 같은 revision이 maxCaptureAttemptsPerRevision을 모두 소진하면
   * retry-exhausted 종료 상태가 되며, 새 revision은 장부를 자동으로 초기화한다. `model-unavailable`은 환경 장애이므로
   * 장부에 남기지 않고, 이번 묶음의 모델 작업만 멈춘 뒤 프로세스 내 세션 백오프를 한다(§10). 기존 결과는 덮어쓰지 않는다.
   */
  | {
      /** 이번 작업을 미루었음을 뜻하며, Reconciler가 reason에 따라 장부에 남기고 영속 백오프에 따라 재시도한다. */
      readonly status: 'deferred';
      /** 이번 연기의 안정적인 실패 코드. 백오프 분류와 지표 라벨에 쓴다. */
      readonly reason: MemoryFailureReason;
    };

/** 준비 단계의 검사 결과. 과거 입력 추정은 고정된 o200k_base를 쓰며 프롬프트와 모델 출력은 포함하지 않는다. */
export type CaptureInspection =
  | Exclude<CaptureResult, { readonly status: 'updated' }>
  | {
      readonly status: 'ready';
      readonly historyInputTokens: number;
      readonly agentName?: string;
      readonly projectName?: string;
      readonly workspaceDir?: string;
    };

export interface MemoryInspection {
  readonly createdBeforeMs: number;
  readonly captures: readonly (SessionCaptureCandidate & {
    readonly inspection:
      | CaptureInspection
      | { readonly status: 'backoff'; readonly attempt: CaptureAttemptRow };
  })[];
  readonly consolidation: {
    readonly cooldownUntilMs: number;
    readonly documents: readonly {
      readonly sessionId: string;
      readonly selected: boolean;
      readonly reason: 'selected' | 'selection-limit' | 'input-budget';
      readonly changed: boolean;
      readonly tokens: number;
    }[];
    readonly notes: readonly {
      readonly sessionId: string;
      readonly changed: boolean;
      readonly tokens: number;
    }[];
  };
}

/** 단일 Session 추출의 진입점. 한 번 호출에 Session 하나만 처리하며 정리를 일으키지 않는다. */
export interface CaptureService {
  /** sourceRevision, source digest, 추출 계약이 모두 변하지 않으면 `unchanged`를 반환하며 모델 할당량을 다시 소비하지 않는다. */
  capture(candidate: SessionCaptureCandidate): Promise<CaptureResult>;
}

// ---------------------------------------------------------------------------
// 5.6 ConsolidationService
// ---------------------------------------------------------------------------
/** 단일 scope 정리의 결과. `published`와 `empty`만 완료 표시를 전진시킨다. */
export type ConsolidationResult =
  /** 모델 창이 부족하면 바로 건너뛴다. 발행하거나 기준선을 전진시키지 않고 실패 백오프에도 들어가지 않는다. */
  | {
      readonly status: 'skipped';
      readonly reason: 'model-context-too-small';
      /** 이번 회차에 해석한 모델의 등록 창. 진단 이벤트에서 위치를 찾는 데 쓴다. */
      readonly contextWindow: number;
    }
  /** 모든 파일을 재구축했고, 완료 표시와 기준선 스냅샷을 같은 트랜잭션으로 전진시켰다. */
  | {
      /** 색인, 요약, 선택 집합에서 빠진 파일 정리, 완료 표시, 기준선 스냅샷이 모두 제출되었음을 뜻한다. */
      readonly status: 'published';
      /** 이번 회차 전체 선택 집합의 정규 입력 지문. consolidated_digest에 이미 기록되었다. */
      readonly inputDigest: string;
      /** 이번 회차에 실제로 포함한 전체 Session 수. 상한에 잘렸거나 내용이 없는 Session은 제외한다. */
      readonly sessionCount: number;
    }
  /**
   * `unchanged`  — inputDigest가 그대로이고 파일이 최소 검증을 통과해 이번 회차에는 할 일이 없다.
   * `cooldown`   — 지난 성공 발행 후 publicationCooldownMs가 지나지 않아 이번 회차는 건너뛰고 선택 집합도 읽지 않는다.
   *                거버넌스 수렴과 최초 발행(consolidated_digest IS NULL)은 이 상태를 우회한다.
   * `empty`      — 선택 집합이 비어 파생 파일을 삭제하고 빈 선택 집합 digest를 기록했다.
   * `stale-input`— 끝날 때 다시 읽어 보니 epoch나 선택 집합이 바뀌어 완료 표시를 전진시키지 않으며 새 회차가 처리한다.
   */
  | {
      /** 구체적인 의미는 이 유니언 타입 위의 설명 참고. cooldown과 stale-input은 모두 완료 표시를 전진시키지 않는다. */
      readonly status: 'unchanged' | 'cooldown' | 'empty' | 'stale-input';
    }
  /** 복구 가능한 장애. 해당 scope는 백오프 후 재시도한다. 이미 교체한 개별 파일은 남기고 완료 표시는 전진시키지 않는다. */
  | {
      /** 이번 정리를 미루었으며 현재 완료 표시는 원래 값을 유지한다는 뜻이다. */
      readonly status: 'deferred';
      /** 이번 연기의 안정적인 실패 코드. scope 단위 백오프와 지표 라벨에 쓴다. */
      readonly reason: MemoryFailureReason;
    };

/** 단일 scope의 색인과 요약 재구축 진입점. INIT은 현재 전체 선택 집합에서 생성하고, INCREMENTAL은 이전 버전 산출물을 편집한다(§5.6). */
export interface ConsolidationService {
  /**
   * 지정한 scope의 현재 색인과 요약을 재구축한다. 같은 scope는 직렬로 실행한다. 동시 호출은 §11의 쓰기 상호 배제 구역이
   * 직렬화하므로 교차 쓰기가 생기지 않는다. `reason`이 'governance'면 성공 냉각을 우회한다(거버넌스 수렴, forget/Reset 이후).
   */
  rebuild(
    scopeKey: ScopeKey,
    options?: { readonly reason?: 'routine' | 'governance' },
  ): Promise<ConsolidationResult>;
  /**
   * 더는 이어 실행할 수 없는 초안을 삭제한다(Reset, 망각 등 거버넌스 변경, 이어 실행 횟수나 보존 기간 상한 도달). 모델을 호출하지 않으며,
   * 조정 회차마다 할당량 검사 전에 실행하므로, 초안 속의 이미 잊은 내용이 할당량 부족 때문에 디스크에 계속 남지 않는다.
   */
  dropStaleCheckpoints(): Promise<void>;
  /** 기억 쓰기를 끈 뒤 모든 초안을 삭제한다. 이후에는 정리하지 않으므로 초안 속 세션 기억 사본을 디스크에 남기지 않는다. */
  discardCheckpoints(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 5.7 RecallService
// ---------------------------------------------------------------------------
/** 요약 주입 결과. ready가 아닌 세 가지 결과 모두 Turn을 막지 않으며 호출자는 기억 없이 계속한다. */
export type MemorySummaryResult =
  | {
      /** markdown이 읽기 관문을 통과해 현재의 새 Turn에 주입할 수 있음을 뜻한다. */
      readonly status: 'ready';
      /** 현재 memory_summary.md의 전체 본문. 길이 제한은 생성 단계가 책임지며 읽는 쪽은 자르지 않는다. */
      readonly markdown: string;
    }
  | {
      /**
       * `empty`는 현재 완료된 뷰가 없음을, `disabled`는 recallEnabled가 꺼졌음을,
       * `scope-unresolved`는 요청 세션을 읽을 수 없음을 뜻한다. 세 경우 모두 기억 없이 Turn을 계속한다.
       */
      readonly status: 'empty' | 'disabled' | 'scope-unresolved';
    }
  | {
      /** 읽기 중 인프라나 내용 검증 장애를 만났음을 뜻하며, 이번 Turn은 기억 없이 계속한다. */
      readonly status: 'unavailable';
      /** 로그, 지표, Desktop 매핑에 쓰는 안정적인 실패 코드. Agent 컨텍스트에는 주입하지 않는다. */
      readonly reason: MemoryFailureReason;
    };

/** Desktop 상태 화면에 필요한 범위 스냅샷. */
export type MemoryScopeStatusResult =
  | {
      readonly status: 'ok';
      /** 세 가지 능력의 현재 판정. §5.2 MemoryAccessDecision에서 그대로 가져온다. */
      readonly access: MemoryAccessDecision;
      /** 현재 선택 집합으로 계산한 inputDigest가 consolidated_digest와 다르면 true. */
      readonly rebuildPending: boolean;
      readonly resetEpoch: number;
      /** 마지막 정리 완료 시각. 정리를 마친 적이 없으면 undefined. */
      readonly lastConsolidatedAtMs?: number;
    }
  | { readonly status: 'scope-unresolved' }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/** 세션 기억 문서 하나의 읽기 결과. */
export type MemoryReadResult =
  | {
      /** 해당 Session이 여전히 현재 선택 집합 자격 안에 있고 문서가 비어 있지 않음을 뜻한다. */
      readonly status: 'ok';
      /** sessions/<sessionId>.md의 현재 전체 본문(§6.2 구체화 형식). */
      readonly markdown: string;
      /** 망각 규칙 미러 내용(§6.2 규칙 형식). 규칙이 없으면 생략한다. §5.15 GetMemoryV2SessionDoc이 함께 반환한다. */
      readonly rulesMarkdown?: string;
      /** 대응하는 output_digest. 호출자가 색인과 같은 묶음인지 판단하는 데 쓴다. */
      readonly outputDigest: string;
    }
  | {
      /** `not-found`는 상태 행 없음, 제외됨, 빈 문서의 세 경우를 포괄하며 호출자는 구분하지 않는다. */
      readonly status: 'not-found' | 'disabled' | 'scope-unresolved';
    }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/** 현재 범위의 세션 기억 문서를 페이지 단위로 나열해 Desktop 관리 화면에 제공한다. */
export type MemoryListResult =
  | {
      /** 이 페이지가 반환되었음을 뜻한다. sessions는 빈 배열일 수 있다. */
      readonly status: 'ok';
      /** 이 페이지의 세션 기억 메타데이터. 선택 집합 순서로 나열한다. */
      readonly sessions: readonly MemoryListedSession[];
      /** 다음 페이지 커서. undefined면 마지막 페이지에 도달한 것이다. */
      readonly nextCursor?: string;
    }
  | { readonly status: 'empty' | 'scope-unresolved' }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/** Desktop 목록에 표시하는 세션 기억 문서 하나의 요약. */
export interface MemoryListedSession {
  /** 출처 Session. 망각과 상세 읽기가 이를 입력으로 받는다. */
  readonly sourceSessionId: string;
  /** 문서의 1단계 제목(세션 주제). 목록 표시에 쓰며 제목이 없으면 빈 문자열이다. */
  readonly title: string;
  readonly byteSize: number;
  readonly hasForgetRules: boolean;
  /** 추출 시각. 사용자가 정렬할 때 쓴다. */
  readonly capturedAtMs: number;
  /** 마지막으로 인용된 시각. 인용된 적이 없으면 undefined. */
  readonly lastUsedAtMs?: number;
}

/** 사용 장부 기록 결과. 페이로드가 없는 결과도 Service 계층의 통일된 `{ status }` 형태를 유지한다. */
export type MemoryUsageResult =
  | { readonly status: 'updated' | 'scope-unresolved' }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/**
 * 회상 쪽의 모든 읽기 진입점. 모든 메서드는 먼저 AccessPolicy와 `consolidated_digest` 읽기 관문을 거치며,
 * 매번 현재 상태(뷰 파일 또는 문서 구체화)를 읽는다. Turn 시작 시점의 버전에 고정하지 않는다(§5.7).
 */
export interface RecallService {
  /** Turn마다 한 번 호출해 주입할 요약 본문을 반환한다. ready가 아닌 결과는 이번 Turn에 요약을 보여 주지 않는다는 뜻이다. */
  loadSummaryForNewTurn(requestSessionId: string): Promise<MemorySummaryResult>;

  /**
   * Desktop 상태 화면에 필요한 모든 필드를 한 번에 반환하며, §9의 `GetMemoryV2Status`를 담당한다.
   * canManage만 요구한다. 세션을 읽을 수 없으면 던지지 않고 status가 scope-unresolved인 결과를 반환한다.
   */
  getScopeStatus(requestSessionId: string): Promise<MemoryScopeStatusResult>;

  /** 도구 등록의 접근 판정. 요약이나 범위 행의 존재 여부와 무관하다. */
  canRecall(requestSessionId: string): Promise<boolean>;
  /** 사용자의 명시적 수정 요청은 전역 회상 스위치와 무관하며 세션 자격은 계속 따른다. */
  canSubmitNote(requestSessionId: string): Promise<boolean>;
  search(
    input: MemoryFileSearchInput & { readonly requestSessionId: string },
  ): Promise<MemoryFileResult<MemoryFileSearchOutput>>;
  read(
    input: MemoryFileReadInput & { readonly requestSessionId: string },
  ): Promise<MemoryFileResult<MemoryFileReadOutput>>;

  /** 세션 기억 문서 하나의 현재 구체화 내용을 읽는다(§6.2 형식, 미러와 바이트 단위로 일치). */
  readSessionMemory(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 대상 범위를 해석하며 호출자는 scope를 만들지 않는다. */
    readonly requestSessionId: string;
    /** 대상 Session 식별자. 서비스가 문자 집합과 scope 소속을 검증한다. */
    readonly sessionId: string;
  }): Promise<MemoryReadResult>;

  /**
   * 현재 범위의 세션 기억 문서를 페이지 단위로 나열하며, §9의 `ListMemoryV2Sessions`를 담당한다.
   * canManage만 요구하고 recallEnabled의 영향을 받지 않는다. 회상을 꺼도 사용자는 기존 기억을 보고 관리할 수 있다.
   */
  listSessionMemories(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 범위를 해석하고 관리 권한을 검증한다. */
    readonly requestSessionId: string;
    /** 이전 페이지가 반환한 nextCursor. 첫 페이지에서는 생략한다. 커서는 현재 consolidated_digest 안에서만 유효하다. */
    readonly cursor?: string;
    /** 기본 50, 범위 1..200. */
    readonly limit?: number;
  }): Promise<MemoryListResult>;

  /**
   * 인용 마커가 스스로 알린 출처 Session을 기록해(§5.7 인용 프로토콜) 보존 시간을 전진시킨다.
   * 존재하고 scope가 같은 행은 `max(existing, usedAtMs)`로 전진시킨다. 없거나 scope를 넘는 항목은 무시하고 개수를 보고한다.
   */
  recordUsage(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 범위를 해석한다. */
    readonly requestSessionId: string;
    /** 답변 끝의 인용 마커가 스스로 알린 출처 Session. */
    readonly sourceSessionIds: readonly string[];
    /** `max(existing, usedAtMs)`로 단조 전진하므로, 순서가 뒤바뀌어 도착해도 보존 시간이 뒤로 가지 않는다. */
    readonly usedAtMs: number;
  }): Promise<MemoryUsageResult>;
}

// ---------------------------------------------------------------------------
// 5.8 GovernanceService
// ---------------------------------------------------------------------------
/** 거버넌스 작업의 통일 결과. 성공은 도메인 상태가 제출되었다는 뜻일 뿐이며, 파생 파일은 이번 호출이나 백그라운드가 수렴시킨다. */
export type GovernanceResult =
  | {
      /** 도메인 상태가 제출되었고 해당 scope가 재구축 대기에 들어갔음을 뜻한다. */
      readonly status: 'accepted-for-rebuild';
      /** 영향받는 범위. Desktop이 "기억 파일 업데이트 중"을 표시하는 데 쓴다. */
      readonly scopeKey: ScopeKey;
    }
  | {
      /**
       * `content-not-found`는 대상 텍스트가 사실 계층과 뷰 파일 어디에도 없음을 뜻한다.
       * `unchanged`는 작업은 적법하지만 현재 상태가 이미 충족되어 새 재구축 대기가 생기지 않았음을 뜻한다.
       */
      readonly status: 'content-not-found' | 'unchanged' | 'scope-unresolved';
    }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

export type AdHocNoteResult = MemoryFileResult<MemoryNoteOutput>;

/** Reset 결과에는 새 시대 번호가 추가로 담기며 Desktop 확인과 지표 기록에 쓴다. */
export type ResetResult =
  | {
      /** epoch가 전진했고, 상태 행(문서와 망각 규칙 포함)과 기준선이 비워졌으며, 읽기는 즉시 빈 값을 반환함을 뜻한다. */
      readonly status: 'reset';
      readonly scopeKey: ScopeKey;
      /** 전진한 시대 번호. 이 시대에 생성된 Session만 새 추출 결과에 들어갈 수 있다. */
      readonly resetEpoch: number;
      /** 파일 삭제가 이번 호출 안에서 끝났는지 여부. false면 Reconciler에 재시도를 맡기며 읽기는 여전히 빈 값이다. */
      readonly filesDeleted: boolean;
    }
  | { readonly status: 'scope-unresolved' }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/** 보존 정리 한 묶음의 도메인 결과. */
export type RetentionResult =
  | {
      readonly status: 'completed';
      /** 이번 묶음에서 실제로 삭제한 (scopeKey, sessionId) 쌍. 지표와 로그에 쓴다. */
      readonly prunedSessions: readonly {
        readonly scopeKey: ScopeKey;
        readonly sessionId: string;
      }[];
      /** 영향을 받아 재구축해야 하는 범위. */
      readonly affectedScopeKeys: readonly ScopeKey[];
    }
  | { readonly status: 'unavailable'; readonly reason: MemoryFailureReason };

/**
 * 기억에 대한 사용자와 시스템의 거버넌스 작업. 모두 동기 반환하며 모델의 재정리를 기다리지 않는다.
 * 직접 편집과 상태 제출은 이번 호출 안에서 끝내고, 모델 수준의 재구성은 백그라운드가 수렴시킨다(§5.8).
 */
export interface GovernanceService {
  /**
   * §5.18 Ad-hoc Note 채널: 사용자의 명시적인 기억/망각 의도를 그 턴에 note-* 합성 세션 문서로 남긴다.
   * 모델 비용은 없다. 기억과 망각은 저장 계층에서 구분하지 않으며 의미는 정리 agent가 실행한다.
   */
  addAdHocNote(input: {
    readonly requestSessionId: string;
    readonly toolCallId: string;
    /** 이번 호출을 시작한 Turn. 요약 쓰기가 실제 사용자 입력의 루트 세션 Turn에서 일어났는지 이것으로 판정한다. */
    readonly turnId: string;
    readonly note: string;
  }): Promise<AdHocNoteResult>;

  /** 특정 내용을 잊는다: 세 계층을 직접 편집해 대상 텍스트를 즉시 제거하고, 출처 세션에 망각 규칙을 추가한다. */
  forgetContent(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 범위를 해석하고 거버넌스 권한을 검증한다. */
    readonly requestSessionId: string;
    /** 대상 내용의 출처 Session. 내용에 출처가 없으면(뷰에만 존재) 생략하며, 이때는 뷰만 직접 편집한다. */
    readonly sourceSessionId?: string;
    /** 잊을 정확한 텍스트. 사용자가 뷰나 세션 문서에서 선택한 것이며 줄 단위 글자 그대로 일치로 제거한다. */
    readonly targetText: string;
  }): Promise<GovernanceResult>;

  /** 세션 전체의 기억을 잊는다: 문서를 비우고, 이후 재추출을 프로그램 수준에서 제외하며, 색인에서 해당 출처 항목을 직접 편집해 제거한다. */
  forgetSession(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 범위를 해석하고 거버넌스 권한을 검증한다. */
    readonly requestSessionId: string;
    /** 통째로 잊을 출처 Session. */
    readonly sourceSessionId: string;
  }): Promise<GovernanceResult>;

  /** 범위 전체를 비우고 새 시대를 만든다. 오호출을 막기 위해 `confirmed`는 반드시 리터럴 true여야 한다. */
  resetScope(input: {
    /** 요청을 보낸 세션. 서비스가 이것으로 범위를 해석하고 Reset 권한을 검증한다. */
    readonly requestSessionId: string;
    /** 호출자는 사용자 확인을 마친 뒤에만 리터럴 true를 전달한다. 다른 값은 적법한 요청이 아니다. */
    readonly confirmed: true;
  }): Promise<ResetResult>;

  /** 외부 컨텍스트 정책에 따라 특정 Session을 제외한다: 상태 행은 남기고 문서를 비우고 미러를 삭제해, 같은 revision을 반복 재시도하지 않게 한다. */
  excludeSession(input: {
    /** 제외할 Session 자신. 서비스가 이것으로 소속 범위를 해석한다. */
    readonly requestSessionId: string;
    /** 안정적인 제외 원인. exclusion_reason에 기록해 이후 정책 재평가에 쓴다. */
    readonly reason: string;
  }): Promise<GovernanceResult>;

  /** SessionSystem이 세션을 삭제한 뒤의 콜백. 상태 행(문서와 망각 규칙 포함)과 미러를 제거한다. */
  onSessionDeleted(input: {
    /** 삭제된 Session이 속했던 세션 컨텍스트. SessionSystem은 삭제 전에 해석해 전달해야 한다. */
    readonly requestSessionId: string;
  }): Promise<GovernanceResult>;

  /**
   * 보존 정리 한 묶음을 실행하며 Reconciler가 회차마다 호출한다(§5.10).
   * `last_used_at_ms ?? captured_at_ms`로 창 초과를 판단해 상태 행(문서와 규칙 포함)과 해당 미러를 삭제한다.
   * forget / Reset과 「삭제 후 재구축 대기」라는 의미를 공유하므로 Reconciler가 아니라 거버넌스 노드에 속한다.
   */
  applyRetention(input: {
    /** 판정 기준 시각. */
    readonly nowMs: number;
    /** 보존 창. config.retentionDays에서 가져온다. */
    readonly retentionDays: number;
    /** 묶음당 상한. 조정 한 회차가 쓰기 상호 배제 구역을 오래 점유하지 않게 한다. */
    readonly limit: number;
  }): Promise<RetentionResult>;
}

// ---------------------------------------------------------------------------
// 5.9 LegacyMigrationService
// ---------------------------------------------------------------------------
/** 마이그레이션 대기 중인 이전 기억 파일 하나. 마이그레이션은 이를 합성 세션으로 취급해 Reconciler에 스케줄을 맡긴다(§8.3). */
export interface LegacyMigrationCandidate {
  /** 합성 세션 ID: `legacy-` + 출처 agent와 상대 경로의 해시. 파일 이름으로 안전하고 다시 실행해도 같다. */
  readonly sessionId: string;
  /** 파일 내용 다이제스트. 실패 장부는 이것 단위로 횟수를 세며, 내용이 바뀌면 재시도 횟수를 다시 얻는다. */
  readonly sourceRevision: string;
  /** 마이그레이션 문서에 표기하는 출처 agent. */
  readonly agentName: string;
  /** dataDir 기준 상대 출처 경로. 로그와 문서 출처 표시에만 쓴다. */
  readonly sourceFile: string;
  readonly content: string;
  /**
   * 사용자가 직접 쓴 프로필에서 온 경우 true. 사용자 프로필 `memory/user.md`는 더는 마이그레이션하지 않으므로 마이그레이션 항목은 항상 false다.
   * 이 필드는 마이그레이션 모델 입력에 속하므로, 마이그레이션 계약이 바뀌지 않도록 그대로 둔다.
   */
  readonly userAuthored: boolean;
}

/** 이전 파일 하나의 마이그레이션 결과. */
export type LegacyMigrationResult =
  /** 세션 기억으로 제출됨. `empty`는 모델이 옮길 내용이 없다고 판정한 것이며 역시 완료로 본다. */
  | { readonly status: 'migrated' | 'empty' }
  /** 완료되지 않음. 원인 코드는 환경 장애와 파일 자체의 문제를 구분하며, 횟수 산입 여부는 Reconciler가 정한다. */
  | { readonly status: 'deferred'; readonly reason: MemoryFailureReason }
  /** 호출 중에 계약이 바뀌었거나 범위가 Reset되어 이번 결과는 무효이며 다음 회차에 다시 한다. */
  | { readonly status: 'stale-input' };

/**
 * 이전 기억의 조용한 마이그레이션(§8). 사용자가 활성화 안내에서 마이그레이션을 선택하면 메인 Agent의 이전 파일과 사용자 프로필을 하나씩 전역 범위로 옮긴다.
 * 파일마다 한 번만 옮기며 진행 상황은 안내 기록에 영속화한다. Reset해도 이전 기억이 다시 옮겨지지 않는다.
 */
export interface LegacyMigrationService {
  /** 마이그레이션이 요청된 경우 아직 끝나지 않은 이전 파일을 반환한다. 요청되지 않았거나 모두 끝났으면 빈 값을 반환한다. */
  listPending(): Promise<readonly LegacyMigrationCandidate[]>;
  /** 이전 파일 하나를 마이그레이션해 바로 세션 기억으로 제출한다. 다음 정리 회차에 자동으로 포함된다. */
  migrate(candidate: LegacyMigrationCandidate): Promise<LegacyMigrationResult>;
  /** 파일이 재시도 횟수를 다 채우면 포기로 등록해 처리 완료로 간주하고, 마이그레이션이 마무리될 수 있게 한다. */
  abandon(candidate: LegacyMigrationCandidate): Promise<void>;
}

// ---------------------------------------------------------------------------
// 5.10 Reconciler
// ---------------------------------------------------------------------------
/** 깨우기 신호(§5.10). 루트 작업 입력 Turn은 과거 세션 추출을 허용하고, 거버넌스 작업은 기존 뷰 유지보수만 신청한다. */
export type MemoryWakeSignal =
  | {
      readonly kind: 'task-start';
      /** 깨우기를 일으킨 세션. 후보 제외 집합에 들어가며 로그와 지표에서 위치를 찾는 데에도 쓴다. */
      readonly triggerSessionId: string;
      /** 깨우기를 일으킨 Turn. 같은 Turn 안의 중복 이벤트를 걸러내는 데 쓴다. */
      readonly turnId: string;
      /** 트리거 Turn의 신뢰할 수 있는 시작 시각. 후보 생성 시간의 경계가 된다. */
      readonly createdBeforeMs: number;
    }
  | { readonly kind: 'maintenance' }
  /** 활성화 안내에서 마이그레이션을 선택하면 즉시 이전 기억 마이그레이션 한 회차를 신청한다. 일반 추출 후보는 스캔하지 않는다. */
  | { readonly kind: 'legacy-migration' }
  /** 화면 없는 실행 진입점이 수집 한 회차를 명시적으로 신청한다. 작업 깨우기의 후보 규칙과 수령 상한을 그대로 따른다. */
  | { readonly kind: 'manual-capture'; readonly createdBeforeMs: number };

/**
 * 영속 상태에서 할 일을 도출해 직렬로 실행한다. Runtime마다 프로세스 내 drain은 하나뿐이다.
 * 업무 대기열은 저장하지 않는다. 재시작으로 메모리 상태를 잃어도 다음 회차에 DB와 고정 경로에서 모든 작업을 다시 도출한다.
 * ready()는 접수만 열 뿐 스캔하거나 타이머를 만들지 않는다. 깨우기는 kick에서만 온다(§5.10).
 */
export interface Reconciler {
  /** 조립이 끝난 뒤 한 번 호출해 접수를 연다. 실패하면 composition이 서비스 노출 여부를 결정한다. */
  ready(): Promise<void>;

  /** 깨우기 한 번을 기록한다. 중복 깨우기는 병합하며(경계는 가장 이른 Turn 시작 시각, 제외 집합은 합침) 대기열에 쌓거나 호출자를 막지 않는다. */
  kick(signal: MemoryWakeSignal): void;

  /** 새 깨우기 접수를 중단한다. 종료 순서의 첫 단계이며 이미 접수한 작업은 drain이 끝까지 처리한다. */
  stopAdmission(): void;

  /** 할 일이 없거나 중단 신호를 받을 때까지 실행한다. 종료할 때 composition이 호출하고 반환을 기다린다. */
  drain(signal: AbortSignal): Promise<void>;
}

/**
 * 깨우기 신호의 생산자. 루트 작업의 일반 입력 Turn 시작 사실을 소비해 루트 작업 신원을 검증하고 후보 경계를 만든다. Turn 쪽에서 등록하며, 추출 자격을 판정하지 않고 capture를 직접 호출하지도 않는다.
 *
 * 일반 입력 Turn마다 한 번 깨우며 turnId로 중복을 제거한다. 완료, 실패, 중단, 실행 복구, 비정상 종료 재생,
 * 하위 작업 시작, steer(진행 중인 Turn에 합류)는 모두 추출 깨우기를 보내지 않는다(§2.3, §5.10).
 */
export interface MemoryTurnObserver {
  /** best-effort 관찰자: 내부 실패는 지표에만 남기며 Turn 실행에 영향을 주지 않는다. */
  observeTurnStart(input: {
    readonly sessionId: string;
    readonly turnId: string;
    /** Turn 소유자가 제공하는 일반 입력 Turn 사실. 실행 복구, 하위 작업, 비정상 종료 재생은 보내지 않는다. */
    readonly isOrdinaryInputTurn: boolean;
    /** 이번 턴의 입력을 사용자 본인이 작성함. 다른 Agent의 session send, cron, 백그라운드 작업도 평소대로 정리를 깨우지만 요약은 쓰지 않는다. */
    readonly isUserAuthoredInput: boolean;
    /** 신뢰할 수 있는 Turn 시작 시각. 깨우기 신호의 createdBeforeMs로 들어간다. */
    readonly startedAtMs: number;
  }): Promise<void>;

  /**
   * 해당 (sessionId, turnId)가 루트 세션 신원 검증을 마쳤고 사용자 본인이 작성한 입력 Turn인지 여부.
   * 요약 쓰기는 이 사실만 인정한다. 하위 agent, 다른 Agent의 session send, cron, 실행 복구, 순수 도구 체인이
   * 일으킨 Turn은 true를 받지 못하므로, 저장한 note도 사용자에게 보이는 요약에 들어가지 않는다. 기록이 없으면 false로 처리한다.
   */
  isRootInputTurn(sessionId: string, turnId: string): boolean;
}

// ---------------------------------------------------------------------------
// 5.11 ScopeMutationCoordinator
// ---------------------------------------------------------------------------
/**
 * scopeKey별 쓰기 상호 배제 구역. 업무 의미는 없다. 무엇이 capture이고 consolidation인지 알지 못하고
 * 어떤 작업도 일으키지 않으며, 같은 scopeKey의 임계 구역은 직렬, 다른 scopeKey는 병렬임만 보장한다.
 * Reconciler와 독립적으로 존재해, 쓰기 서비스와 Reconciler의 의존 방향을 단방향으로 유지한다(§4.2).
 */
export interface ScopeMutationCoordinator {
  /**
   * 대상 scope의 상호 배제 구역에서 파일과 상태 제출을 한 번 실행한다(§11). capture, governance,
   * consolidation, retention의 같은 scope 파일 변경과 짝이 되는 DB 제출은 반드시 이 메서드를 거쳐야 한다.
   * 모델 호출과 읽기 전용 준비는 잠금 밖에서 실행한다.
   * operation이 예외를 던지면 그대로 위로 던지며 상호 배제 구역은 정상적으로 해제한다.
   */
  withScopeMutation<T>(
    scopeKey: ScopeKey,
    operation: () => Promise<T>,
    options?: {
      /** 완료 후 Reconciler에 즉시 한 회차 깨우기를 요청한다. 거버넌스 작업 뒤에 cooldown을 건너뛰고 재구축을 일으키는 데 쓴다. */
      readonly requestWakeOnComplete?: boolean;
    },
  ): Promise<T>;

  /** composition이 Reconciler를 조립한 뒤 깨우기 콜백을 주입해, 생성 시점의 순환 의존을 피한다. */
  bindWakeSink(wake: () => void): void;
}

// ---------------------------------------------------------------------------
// 5.12 MemoryStateRepository
// ---------------------------------------------------------------------------
/**
 * §6.1 각 테이블의 유일한 읽기/쓰기 경계. 기억 문서, 망각 규칙, 실패 장부, 기준선 스냅샷을 포함한다.
 * 선택 집합이나 자격을 판단하지 않고 호출자가 준 조건을 충실히 실행한다. 모든 복합 쓰기는 단일 AppDb 트랜잭션을 사용한다.
 * 이 port는 AppDb만 다루며 어떤 파일도 읽거나 쓰지 않는다.
 */
export interface MemoryStateRepository {
  /** 현재 시대의 모든 유효 note. 일반 선택 집합과 별개다. */
  listAdHocNotes(scopeKey: ScopeKey): Promise<readonly SessionStateRow[]>;
  /** 같은 키에 같은 원문이면 재시도할 수 있고, 충돌하면 덮어쓰지 않는다. */
  createAdHocNote(
    input: CaptureCommitInput,
  ): Promise<'committed' | 'unchanged' | 'conflicting-call' | 'stale-epoch'>;
  /** 안정적인 scopeKey로 범위 행을 가져오거나 만든다. 첫 접근 때 단일 트랜잭션으로 삽입하며 reset_epoch는 0에서 시작한다. */
  ensureScope(scopeKey: ScopeKey): Promise<MemoryScopeRow>;
  /** 거버넌스 임계 구역 안에서 버전을 올린다. 순수 파일 직접 편집도 똑같이 할 일을 영속화한다. */
  markGovernanceChange(scopeKey: ScopeKey): Promise<void>;
  /** 안정적인 scopeKey로 범위 행을 읽는다. 없으면 undefined를 반환하며 암묵적으로 만들지 않는다. */
  getScope(scopeKey: ScopeKey): Promise<MemoryScopeRow | undefined>;
  /** 해당 scope에 세션 상태 행(note, 마이그레이션 문서, 제외된 행 포함)이 하나라도 있는지 여부. */
  hasSessionStates(scopeKey: ScopeKey): Promise<boolean>;
  /** scope 안 Session 하나의 현재 추출 수위와 문서를 읽는다. 없으면 undefined를 반환한다. */
  getSessionState(scopeKey: ScopeKey, sessionId: string): Promise<SessionStateRow | undefined>;

  /** 추출 결과를 조건부로 제출한다: 문서 본문과 상태 행을 같은 트랜잭션으로 쓰고, 성공하면 해당 Session의 실패 장부 행을 삭제한다. */
  commitCapture(input: CaptureCommitInput): Promise<MemoryCommitResult>;
  /** 실패 장부 기록: 같은 `source_revision`이면 시도 +1과 가장 이른 재시도 시각을 쓰고, revision이 바뀌면 1로 초기화한다. */
  recordCaptureFailure(input: RecordCaptureFailureInput): Promise<void>;
  /** 해당 scope의 모든 실패 장부 행을 읽어, Reconciler가 백오프 기간과 소진 여부를 거르는 데 쓴다(§2.3). */
  listCaptureAttempts(scopeKey: ScopeKey): Promise<readonly CaptureAttemptRow[]>;

  /** §5.6의 정렬과 상한에 따라 현재 선택 집합을 반환한다. 상태 행(문서 본문 포함)만 읽고 파일은 읽지 않는다. */
  selectCurrentSessions(input: SelectionInput): Promise<readonly SessionStateRow[]>;
  /** 완료 표시를 조건부로 전진시키고, 같은 트랜잭션에서 해당 scope의 기준선 스냅샷 행을 통째로 교체한다. */
  commitConsolidation(input: ConsolidationCommitInput): Promise<MemoryCommitResult>;
  /** 해당 scope의 기준선 스냅샷 행을 읽는다. 빈 배열이면 아직 기준선이 없으므로 호출자는 INIT으로 처리한다(§5.6). */
  listBaselineFiles(scopeKey: ScopeKey): Promise<readonly BaselineFile[]>;
  /**
   * 기준선에서 요약의 이 한 줄만 갱신한다(§5.18). note를 저장한 뒤 GovernanceService가 호출해, 정리 작업이
   * 프로그램이 쓴 요청 줄을 기존 내용으로 취급하면서도 사용자가 직접 고친 부분의 기준선 대비 신원은 유지하게 한다. 기준선에 해당 줄이 없거나 내용이
   * 이미 동시 쓰기로 바뀌었으면 stale-input을 반환한다.
   */
  updateBaselineSummary(input: UpdateBaselineSummaryInput): Promise<MemoryCommitResult>;

  /** 거버넌스 직접 편집: 문서 본문 조건부 갱신, output digest, 망각 규칙 추가를 같은 트랜잭션으로 처리한다(§5.8). */
  applyContentEdit(input: ApplyContentEditInput): Promise<MemoryCommitResult>;

  /** 단일 트랜잭션으로 epoch를 전진시키고, 해당 scope의 모든 상태 행(문서와 망각 규칙 포함)과 기준선 스냅샷 행을 비우며, consolidated_digest를 비운다. */
  resetScope(input: ResetScopeInput): Promise<ResetScopeRow>;
  /** Session 제외 상태를 조건부로 쓰고 문서를 비운다. revision이 이미 바뀌었으면 stale-input을 반환해 새 회차가 다시 판단하게 한다. */
  excludeSession(input: ExcludeSessionInput): Promise<MemoryCommitResult>;
  /** 세션이 삭제되면 상태 행(문서와 규칙 포함)을 제거한다. `unchanged`는 원래 그 행이 없었다는 뜻이다. */
  deleteSessionState(input: DeleteSessionInput): Promise<'updated' | 'unchanged'>;
  /** 존재하고 scope가 같은 출처 Session의 last_used_at_ms를 전진시킨다. 맞지 않는 항목은 무시하고 개수를 반환한다. */
  recordUsage(input: RecordUsageInput): Promise<RecordUsageRow>;
  /** 창을 벗어난 후보를 전역 읽기 전용으로 나열한다. GovernanceService가 scope별로 묶은 뒤 각자의 상호 배제 구역에 들어간다. */
  listExpiredSessionCandidates(
    input: ListExpiredSessionCandidatesInput,
  ): Promise<readonly ExpiredSessionCandidate[]>;
  /** 단일 scope 안에서 마감 시각을 다시 확인하고, 여전히 창을 벗어난 요청 행을 삭제한다. */
  pruneExpired(input: PruneExpiredInput): Promise<PruneExpiredRow>;

  /**
   * Reconciler가 상태 쪽 할 일을 한 번에 가져오는 데 쓴다: digest가 맞지 않는 scope, Reset 정리를 끝내지 못한 scope.
   * AppDb의 테이블만 조회하며 파일 존재 여부는 판단하지 않는다. 파일 쪽 누락은 Reconciler가 §5.13의 디렉터리 나열로 보충한다.
   */
  listReconciliationWork(nowMs: number): Promise<ReconciliationWork>;
}

// ---------------------------------------------------------------------------
// 5.13 MemoryFileStore
// ---------------------------------------------------------------------------
/**
 * §2.6 범위 디렉터리 안 파일의 읽기/쓰기 경계. 디렉터리의 모든 파일은 파생 미러이며(§2.1) DB에서 재구축할 수 있다.
 * 쓰기 의미는 temp + rename으로 통일한다(§6.3). 반환은 해당 파일 하나가 완전히 교체되었다는 뜻일 뿐,
 * 이번 정리 회차의 완료를 뜻하지 않으며 다른 파일과 같은 묶음에서 나왔다고 보장하지도 않는다.
 * 읽기 메서드는 파일이 없으면 모두 undefined를 반환하며, 다시 구체화할지, 재구축할지, 빈 값으로 볼지는 호출자가 정한다.
 * 이 port는 DB 상태를 알지 못하며 파일 내용을 결정하지도 않는다.
 */
export interface MemoryFileStore extends ConsolidationWorkdirStore {
  writeAdHocNoteMirror(scopeKey: ScopeKey, filename: string, markdown: string): Promise<void>;
  readAdHocNoteMirror(scopeKey: ScopeKey, filename: string): Promise<string | undefined>;
  listAdHocNoteFiles(scopeKey: ScopeKey): Promise<readonly string[]>;
  deleteAdHocNoteMirror(scopeKey: ScopeKey, filename: string): Promise<void>;
  /** Session 하나의 미러 파일을 구체화한다. 내용은 호출자가 §6.2에 따라 content로 조립한 결과다. */
  writeSessionMemory(scopeKey: ScopeKey, sessionId: string, markdown: string): Promise<void>;
  /** Session 하나의 현재 미러 파일을 읽는다. 파일이 없으면 undefined를 반환하며 다른 scope는 읽지 않는다. */
  readSessionMemory(scopeKey: ScopeKey, sessionId: string): Promise<string | undefined>;
  /** Session 하나의 미러 파일을 삭제한다. 파일만 처리하며 상태 행은 삭제하지 않는다. */
  deleteSessionMemory(scopeKey: ScopeKey, sessionId: string): Promise<void>;

  /** Session 하나의 망각 규칙 미러 `sessions/<sessionId>.rules.md`를 구체화한다. 내용은 forget_rules 열에서 온다. */
  writeSessionRules(scopeKey: ScopeKey, sessionId: string, markdown: string): Promise<void>;
  /** Session 하나의 망각 규칙 미러를 읽는다. 파일이 없으면 undefined를 반환한다. */
  readSessionRules(scopeKey: ScopeKey, sessionId: string): Promise<string | undefined>;
  /** Session 하나의 망각 규칙 미러를 삭제한다. 규칙 본체는 DB에 있으므로 미러를 지워도 규칙은 계속 적용된다. */
  deleteSessionRules(scopeKey: ScopeKey, sessionId: string): Promise<void>;

  /** 대상 scope의 `MEMORY.md`를 통째로 교체한다. 이 파일 하나만 제출하며 consolidated_digest는 전진시키지 않는다. */
  writeMemoryIndex(scopeKey: ScopeKey, markdown: string): Promise<void>;
  /** 대상 scope의 `MEMORY.md`를 읽는다. 파일이 없으면 undefined를 반환한다. */
  readMemoryIndex(scopeKey: ScopeKey): Promise<string | undefined>;
  /** 대상 scope의 `memory_summary.md`를 통째로 교체한다. 이 파일 하나만 제출하며 consolidated_digest는 전진시키지 않는다. */
  writeMemorySummary(scopeKey: ScopeKey, markdown: string): Promise<void>;
  /** 대상 scope의 `memory_summary.md`를 읽는다. 파일이 없으면 undefined를 반환한다. */
  readMemorySummary(scopeKey: ScopeKey): Promise<string | undefined>;

  /** 디렉터리에 실제로 있는 sessionId(규칙 미러 제외)를 반환한다. 선택 집합에서 빠진 뒤 지워야 할 잔여 파일을 찾는 데 쓴다. */
  listSessionMemoryFiles(scopeKey: ScopeKey): Promise<readonly string[]>;
  /** Reset이나 빈 선택 집합일 때 해당 scope 디렉터리를 비운다. 실패하면 Reconciler가 재시도하며 트랜잭션을 막지 않는다. */
  deleteScopeFiles(scopeKey: ScopeKey): Promise<void>;
  /** 이전 회차가 중단되며 남긴 임시 파일을 정리한다. 조정 회차를 시작할 때마다 호출한다. */
  cleanupTemps(scopeKey: ScopeKey): Promise<void>;
  /** `scopes/` 아래 모든 디렉터리 이름을 나열해, Reconciler가 global이 아닌 고아 디렉터리를 삭제하게 한다(§6.4). */
  listScopeDirs(): Promise<readonly string[]>;
  /** scope 디렉터리 하나를 통째로 삭제한다(고아 회수용). 디렉터리가 없으면 조용히 성공한다. */
  deleteScopeDir(dirName: string): Promise<void>;

  /** Agent의 이전 버전 기억 디렉터리를 읽는다(§8.1). 읽기 전용으로 이전 파일을 고치지 않으며, 사용자 프로필은 포함하지 않는다. */
  readLegacyAgentSources(agentName: string): Promise<
    readonly {
      /** dataDir 기준 상대 경로. 합성 Session ID의 해시에 참여한다. */
      readonly sourceFile: string;
      readonly content: string;
    }[]
  >;
  /**
   * 이전 버전 마이그레이션은 “내 정보”(`memory/user.md`)를 빈 파일로 썼고 원문은 사본 `<dataDir>/memories/legacy/user.md`에 남아 있다.
   * 프로필이 여전히 빈 파일이고 사본에 내용이 있으면 사본으로 되쓰고 true를 반환한다. 그 밖의 경우에는 건드리지 않고 false를 반환한다.
   */
  restoreClearedUserProfile(): Promise<boolean>;
  /** Reset할 때 사용자 프로필의 마이그레이션 사본을 삭제한다. */
  deleteLegacyUserSnapshot(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 5.14 AgentAdapter
// ---------------------------------------------------------------------------
/** 세 도구는 신뢰할 수 있는 호출 컨텍스트를 공유하며, 모델 매개변수에는 각자의 업무 필드만 담는다. */
export interface MemoryAgentTool {
  readonly name: MemoryToolInput['tool'];
  readonly description: string;
  execute(
    input: MemoryToolInput,
    context: {
      readonly requestSessionId: string;
      readonly toolCallId: string;
      /** 런타임이 조립한 per-turn 컨텍스트가 제공하는 Turn 신원. */
      readonly turnId: string;
    },
  ): Promise<MemoryToolOutput>;
}

/**
 * Prompt 주입과 도구 조립. scope를 결정하거나 권한을 판정하지 않는다. 둘 다 RecallService 내부에서
 * AccessPolicy를 거쳐 처리하며, 이 어댑터는 결과만 소비한다.
 */
/** 모델에 보이는 요약 형태. 구조는 Turn 시스템의 MemorySummaryContext와 같다(§2.5). */
export type MemorySummaryContext =
  | { readonly status: 'ready'; readonly content: string }
  | { readonly status: 'none' }
  | { readonly status: 'disabled' };

export interface MemoryAgentContribution {
  /**
   * Turn이 열릴 때 한 번 호출한다. 시스템 프롬프트의 안정적인 규칙과 도구만 정하며 요약은 읽지 않는다.
   * 권한이 없으면 빈 developerBlocks와 빈 tools를 반환하고 기억 없이 Turn을 계속한다.
   */
  prepare(sessionId: string): Promise<{
    /** 시스템 프롬프트의 기억 규칙. 내용이 요약에 따라 변하지 않아 프롬프트 접두사를 안정적으로 유지한다. */
    readonly developerBlocks: readonly string[];
    /** 이번 Turn에서 쓸 수 있는 도구. 회상이 꺼지면 빈 배열이다. */
    readonly tools: readonly MemoryAgentTool[];
  }>;

  /**
   * 현재 요약의 모델에 보이는 형태: 완전한 `<system-reminder>` 블록이며 본문은 이스케이프했다.
   * Turn 시스템이 Turn마다 한 번 호출한다(§2.5). 같은 컨텍스트 창에 이미 요약 메시지가 있으면 그대로 고정하고,
   * 없으면 `ready`의 본문을 넣는다. `none`(아직 생성되지 않았거나 저장소 읽기 실패)은 넣지도 빼지도 않는다.
   * `disabled`(회상 권한 없음, Reset 전에 만든 세션 포함)면 모델 요청에서 기존 요약을 뺀다.
   */
  loadSummaryContext(sessionId: string): Promise<MemorySummaryContext>;

  /**
   * Turn이 끝날 때 한 번 호출해, 답변 끝의 인용 마커가 스스로 알린 출처 Session을 RecallService.recordUsage에 제출한다.
   * 턴 전체에 마커가 없으면 호출하지 않는다(§5.7 인용 프로토콜). 어댑터 계층이 마커를 해석하고 사용자에게 보이는 텍스트에서 제거한다.
   * best-effort: 실패는 지표에만 남기며 Turn 결과에 영향을 주지 않는다.
   */
  recordTurnUsage(input: {
    readonly sessionId: string;
    /** 답변 끝의 인용 마커가 스스로 알린 출처 Session. */
    readonly sourceSessionIds: readonly string[];
    readonly completedAtMs: number;
  }): Promise<void>;
}

// ---------------------------------------------------------------------------
// 5.16 공유 타입
// ---------------------------------------------------------------------------
/** Repository 계층의 제출 결과. 추가 페이로드는 없다(§5.1). */
export type MemoryCommitResult = 'committed' | 'unchanged' | 'stale-input';

/** 세션 신원, 표기, 정책 컨텍스트. AccessPolicy의 해석과 판정에 쓴다. */
export type SessionMemoryContextResult =
  | {
      readonly status: 'found';
      readonly sessionId: string;
      /** 런타임이 해석한 정규 Agent 신원. 없어도 표기에만 영향을 준다. */
      readonly canonicalAgentName: string | undefined;
      /** SessionSystem의 Project 이름. Project를 선택하지 않았으면 undefined이며 미표기로 처리한다. */
      readonly projectName: string | undefined;
      /** 세션 작업 디렉터리. 없으면 미표기로 처리한다. */
      readonly workspaceDir: string | undefined;
      readonly createdAtMs: number;
      readonly updatedAtMs: number;
      /** 사용자 최상위 대화 신원. branch와 과거 root를 호환하며 과거 추출 문턱과 무관하다. */
      readonly rootConversation: boolean;
      readonly memoryPolicy?: { readonly writeEnabled: boolean; readonly recallEnabled: boolean };
    }
  | { readonly status: 'not-found' };

/** Reconciler가 capture 후보를 도출할 때 쓰는 최소한의 세션 정보. */
export interface SessionCaptureCandidate {
  readonly sessionId: string;
  readonly createdAtMs: number;
  /** 세션 내용이 마지막으로 바뀐 시각. 유휴 판정과 정렬에 쓴다. */
  readonly updatedAtMs: number;
  /** 세션 내용 리비전 번호. CaptureService가 전체 History를 읽기 전에 변화 없음을 판정하는 데 쓴다. */
  readonly sourceRevision: string;
}

// ---------------------------------------------------------------------------
// §8 활성화 안내
// ---------------------------------------------------------------------------
/** 이전 기억 처리: 안내 진행 / 모두 버리기. 이전 기억이 없으면 none-detected로 기록한다. */
export type MemoryOnboardingLegacyChoice = 'migrate' | 'abandon' | 'none-detected';
/** 기존 세션 처리: 정상 추출 / 모두 더는 추출하지 않음(Reset 시대 의미). */
export type MemoryOnboardingBackfillChoice = 'extract' | 'reset';

export interface MemoryOnboardingRecord {
  readonly completedAtMs: number;
  readonly legacyChoice: MemoryOnboardingLegacyChoice;
  readonly backfillChoice: MemoryOnboardingBackfillChoice;
  /**
   * 마이그레이션을 마친 이전 파일의 합성 세션 ID. 범위 상태와 따로 저장하며, Reset 후에도 이전 기억이 다시 옮겨지지 않는다.
   * 조용한 마이그레이션 버전은 마이그레이션을 선택할 때 빈 배열을 쓴다. 이전 버전 미리보기 흐름은 수락에 성공한 뒤에만 `migrate`를 쓰고 이 필드가 없었으며,
   * 마이그레이션이 이미 완료되었음을 뜻한다.
   */
  readonly migratedLegacySessionIds?: readonly string[];
  /** 재시도 횟수를 다 채워 포기한 이전 파일의 합성 세션 ID. 마이그레이션한 것과 똑같이 처리 완료로 보며 마무리를 막지 않는다. */
  readonly abandonedLegacySessionIds?: readonly string[];
  /** 모든 파일을 처리한 뒤 메인 Agent의 이전 버전 회상을 중지했다. 없으면 다음 회차가 마무리를 보충한다. */
  readonly legacyRecallDisabled?: true;
  /** 마이그레이션을 선택한 시점의 전역 범위 Reset 시대. 이후 Reset이 일어나면 남은 마이그레이션을 중단한다. */
  readonly legacyMigrationResetEpoch?: number;
}

export interface MemoryOnboardingState {
  /** 없거나 손상된 경우 모두 완료 기록이 없는 것으로 본다. */
  readonly record: MemoryOnboardingRecord | undefined;
  readonly needsOnboarding: boolean;
}

export type MemoryOnboardingCompleteResult =
  | { readonly status: 'completed'; readonly record: MemoryOnboardingRecord }
  | { readonly status: 'invalid-query' };

/** 활성화 안내 완료 기록과 표시 판정(§8 머리글). */
export interface MemoryOnboarding {
  inspect(): Promise<MemoryOnboardingState>;
  /** 멱등: 완료 기록이 이미 있으면 그대로 반환하며 마이그레이션 진행 상황을 덮어쓰지 않는다. */
  complete(input: {
    readonly legacyChoice: string;
    readonly backfillChoice: string;
  }): Promise<MemoryOnboardingCompleteResult>;
  /** 이전 파일 하나의 마이그레이션 완료를 등록한다. 완료 기록이 없거나 조용한 마이그레이션 기록이 아니면 무시한다. */
  markLegacySessionMigrated(sessionId: string): void;
  /** 이전 파일 하나가 재시도 횟수를 다 채워 포기했음을 등록한다. */
  markLegacySessionAbandoned(sessionId: string): void;
  /** 마이그레이션 마무리 완료를 등록한다: 메인 Agent의 이전 버전 회상이 중지되었다. */
  markLegacyRecallDisabled(): void;
}

// ---------------------------------------------------------------------------
// 5.17 조립 진입점
// ---------------------------------------------------------------------------
/** initializeMemorySystem의 주입 경계. 모든 required port는 composition root가 제공하며 noop이나 fallback 구현을 두지 않는다. */
export interface InitializeMemorySystemOptions {
  readonly disableLegacyRecall: (agentName: string) => Promise<void>;
  readonly db: AppDb;
  readonly dataDir: string;
  /** SessionSystem 쪽에서 조립한 뒤 주입한다. Memory Runtime은 SessionSystem 구현에 직접 의존하지 않는다. */
  readonly source: SessionMemorySource;
  /** 매번 현재 설정 스냅샷을 읽고 캐시하지 않아, 설정 변경이 다음 조정 회차에 적용된다. */
  readonly config: () => MemoryV2Config;
  readonly model: ModelGateway;
  readonly diagnostics?: MemoryDiagnosticRecorder;
  readonly execution?: MemoryExecutionRecorder;
  readonly nowMs?: () => number;
  /** 백그라운드 실패 보고는 best-effort다. 로컬 상세 로그가 실패를 별도로 기록한다. */
  readonly reportFailure?: (error: unknown) => void;
}

/** 정리된 요약의 파일 편집을 기억 발행 상호 배제에 참여시켜 직접 편집 기준선을 유지한다. */
export interface MemorySummaryEditor {
  withFileEdit<T>(path: string, edit: () => Promise<T>): Promise<T>;
}

/** 조립 결과. 외부에는 index.ts를 통해서만 re-export하며, 서비스 바깥에서 내부 구현을 직접 import하지 않는다. */
export interface InitializedMemorySystem {
  readonly summaryEditor: MemorySummaryEditor;
  readonly executions: MemoryExecutionQuery;
  /** 모델 생성 없는 진단 검사. 프로덕션의 후보, 추출 준비, 정리 선택 집합 규칙을 재사용한다. */
  inspect(createdBeforeMs: number): Promise<MemoryInspection>;
  readonly recall: RecallService;
  readonly governance: GovernanceService;
  readonly legacyMigration: LegacyMigrationService;
  /** 활성화 안내 완료 기록(§8 머리글). Desktop 게이팅에 쓴다. */
  readonly onboarding: MemoryOnboarding;
  readonly reconciler: Reconciler;
  /** 테스트와 진단에서 상호 배제 구역 상태를 관찰하는 용도. 프로덕션 호출자는 직접 쓰지 않는다. */
  readonly scopeMutation: ScopeMutationCoordinator;
  /** Agent 쪽에서 Prompt 주입과 도구를 조립하는 데 쓴다. */
  readonly agent: MemoryAgentContribution;
  readonly turnObserver: MemoryTurnObserver;
  /** 접수를 열기 전 준비를 마친다. 실패하면 runtime이 background infra를 먼저 멈춘 뒤 services를 drain한다. */
  ready(): Promise<void>;
  /** 종료 순서: stopAdmission -> drain -> 리소스 해제. */
  close(): Promise<void>;
}
