export type ScopeKey = string & { readonly __brand: 'MemoryScopeKey' };

/** 기준선 스냅샷과 디스크가 함께 쓰는 요약 파일 이름. note 저장 시 요약 쓰기와 기준선 동기화 모두 이것으로 위치를 찾는다(§5.18). */
export const MEMORY_SUMMARY_FILE = 'memory_summary.md';

/** local_runtime_v2_memory_scopes의 한 행. 전역 단일 범위이며(§2.2), 나중에 다시 분할할 자리를 위해 행 형태를 유지한다. */
export interface MemoryScopeRow {
  readonly scopeKey: ScopeKey;
  readonly resetEpoch: number;
  readonly resetAtMs: number;
  /** 거버넌스 제출 버전. 정리에 성공하면 소비한 수위를 기록한다. */
  readonly governanceRevision: number;
  readonly consolidatedGovernanceRevision: number;
  /** undefined면 현재 읽을 수 있는 기억이 없다는 뜻이며, Reset 후의 읽기 관문이기도 하다. */
  readonly consolidatedDigest: string | undefined;
  readonly lastConsolidatedAtMs: number | undefined;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
}

/** local_runtime_v2_memory_session_states의 한 행. */
export interface SessionStateRow {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  readonly sessionCreatedAtMs: number;
  readonly sourceRevision: string;
  readonly sourceDigest: string;
  readonly captureContractId: string;
  /** 세션 기억 문서를 §6.2에 따라 구체화한 미러 내용 지문. */
  readonly outputDigest: string;
  /** 세션 기억 문서 본문. undefined는 정상적인 빈 결과이거나 제외된 것이며 선택 집합에 들어가지 않는다. */
  readonly content: string | undefined;
  /** 망각 규칙 전문. undefined는 규칙이 없음을 뜻한다. Reset이나 세션 삭제로만 지워진다(§5.8). */
  readonly forgetRules: string | undefined;
  /** 표기 메타데이터(§2.2): 미러 frontmatter에 들어가 보충 구체화 때 바이트 단위로 복원한다. undefined는 미표기다. */
  readonly agentName: string | undefined;
  readonly projectName: string | undefined;
  readonly workspaceDir: string | undefined;
  readonly capturedAtMs: number;
  readonly lastUsedAtMs: number | undefined;
  readonly exclusionReason: string | undefined;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
}

/** local_runtime_v2_memory_capture_attempts의 한 행(§6.1 실패 장부). */
export interface CaptureAttemptRow {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  /** 장부에 묶인 출처 리비전. revision이 바뀌면 횟수를 초기화한다. */
  readonly sourceRevision: string;
  readonly attempts: number;
  readonly lastReason: string | undefined;
  /** 가장 이른 재시도 가능 시각. 시각이 지났다는 것만으로는 깨우기가 생기지 않는다(§2.3). */
  readonly retryAtMs: number;
  readonly updatedAtMs: number;
}

/** recordCaptureFailure의 페이로드. 같은 sourceRevision이면 누적하고, revision이 바뀌면 1로 초기화한다(§6.1). */
export interface RecordCaptureFailureInput {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  readonly sourceRevision: string;
  /** 이번 실패의 안정적인 실패 코드. last_reason에 기록해 지표와 문제 해결에 쓴다. */
  readonly reason: string;
  /** 가장 이른 재시도 가능 시각, now + captureFailureBackoffMs. */
  readonly retryAtMs: number;
  readonly nowMs: number;
}

/** commitCapture의 조건과 페이로드. 문서 본문과 상태 행을 같은 트랜잭션으로 쓴다(§5.12). */
export interface CaptureCommitInput {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  /** History를 읽을 때의 scope 시대. 현재 값과 다르면 stale-input을 반환한다. */
  readonly expectedResetEpoch: number;
  /** 조건부 제출의 근거. 상태 행이 없으면 undefined이며 삽입으로 처리한다. */
  readonly expectedSourceRevision: string | undefined;
  readonly sessionCreatedAtMs: number;
  readonly sourceRevision: string;
  readonly sourceDigest: string;
  readonly captureContractId: string;
  /** §6.2에 따라 구체화한 미러 내용 지문. content가 undefined면 빈 본문으로 계산한다. */
  readonly outputDigest: string;
  /** 세션 기억 문서 본문. undefined는 정상적인 빈 결과를 뜻한다. */
  readonly content: string | undefined;
  /** 표기 메타데이터(§2.2). undefined는 미표기다. */
  readonly agentName: string | undefined;
  readonly projectName: string | undefined;
  readonly workspaceDir: string | undefined;
  readonly capturedAtMs: number;
}

/** applyContentEdit의 조건과 페이로드. 문서 편집과 규칙 추가는 같은 트랜잭션이다(§5.8 망각 직접 편집). */
export interface ApplyContentEditInput {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  readonly expectedResetEpoch: number;
  /** 편집 전 상태 digest. 현재 행과 다르면 stale-input을 반환한다. */
  readonly expectedOutputDigest: string;
  /** 편집 후 문서 본문. undefined는 비움(세션 전체 망각)을 뜻한다. */
  readonly newContent: string | undefined;
  readonly newOutputDigest: string;
  /** 추가할 망각 규칙 텍스트. undefined는 내용만 편집한다는 뜻이다. */
  readonly appendForgetRule: string | undefined;
  /** 함께 기록할 제외 원인(세션 전체 망각용). undefined는 현재 상태 유지다. */
  readonly exclusionReason: string | undefined;
  readonly updatedAtMs: number;
}

/** selectCurrentSessions의 입력. §5.6 선택 집합 규칙 2-5단계에 해당한다. */
export interface SelectionInput {
  readonly scopeKey: ScopeKey;
  /** 이 시각 이후에 생성된 Session만 가져온다. */
  readonly createdAfterMs: number;
  readonly maxSessions: number;
}

/** 기준선 스냅샷의 한 행 페이로드(§6.1 baseline_files). */
export interface BaselineFile {
  /** 'MEMORY.md', 'memory_summary.md' 또는 'sessions/<sessionId>.md'. */
  readonly fileName: string;
  readonly content: string;
}

export interface ConsolidationCommitInput {
  readonly scopeKey: ScopeKey;
  /** 시작과 끝에서 다시 읽은 시대. 둘이 같고 현재 값과도 같아야 한다. */
  readonly expectedResetEpoch: number;
  /** 이번 회차 선택 집합의 (sessionId, outputDigest). 현재 상태와 다르면 stale-input을 반환한다. */
  readonly expectedSelection: readonly {
    readonly sessionId: string;
    readonly outputDigest: string;
  }[];
  readonly inputDigest: string;
  /** 기준선 스냅샷 페이로드: 이번 회차에 디스크에 쓴 산출물 두 개 + 선택 집합의 각 세션 문서. 같은 트랜잭션으로 기준선 행을 통째로 교체한다(§5.6). */
  readonly baselineFiles: readonly BaselineFile[];
  readonly consolidatedAtMs: number;
  /**
   * 이어 실행 발행: 입력이 초안을 저장한 순간에 고정되므로 expectedSelection과 note의 현재 상태는 다시 검증하지 않고,
   * 시대와 여기의 거버넌스 버전이 바뀌지 않았기만을 요구한다. 저장 이후의 새 변화는 다음 증분 정리에 남긴다.
   */
  readonly frozenGovernanceRevision?: number;
}

/** updateBaselineSummary의 조건과 페이로드(§5.18): 기준선에서 요약의 이 한 줄만 고친다. */
export interface UpdateBaselineSummaryInput {
  readonly scopeKey: ScopeKey;
  /** 기준선에 있는 해당 줄의 현재 내용. 다르면 stale-input을 반환하며 동시 쓰기를 덮어쓰지 않는다. */
  readonly expectedContent: string;
  /** 요청 줄을 삽입한 뒤의 요약 전체. 호출자가 기준선 내용에 같은 삽입을 해서 얻는다. */
  readonly content: string;
  readonly updatedAtMs: number;
}

export interface ResetScopeInput {
  readonly scopeKey: ScopeKey;
  readonly requestedAtMs: number;
}

/** resetScope의 제출 결과. 파일 삭제는 트랜잭션 밖에서 실행하며 여기에 반영되지 않는다. */
export interface ResetScopeRow {
  readonly scopeKey: ScopeKey;
  readonly resetEpoch: number;
  readonly resetAtMs: number;
}

/** 세션 제외: 상태 행은 남기고 문서를 비우고 원인을 기록한다(§5.8). */
export interface ExcludeSessionInput {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
  /** 조건부 제출의 근거. 상태 행의 현재 값과 다르면 stale-input을 반환한다. */
  readonly expectedSourceRevision: string | undefined;
  readonly reason: string;
  readonly updatedAtMs: number;
}

export interface DeleteSessionInput {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
}

/** recordUsage의 페이로드. 존재하고 scope가 같은 행은 전진시키고, 나머지는 무시하고 개수를 센다(§5.7 인용 프로토콜). */
export interface RecordUsageInput {
  readonly scopeKey: ScopeKey;
  /** 답변 끝의 인용 마커가 스스로 알린 출처 Session. */
  readonly sourceSessionIds: readonly string[];
  readonly usedAtMs: number;
}

export interface RecordUsageRow {
  /** 실제로 last_used_at_ms를 전진시킨 행 수. */
  readonly updated: number;
  /** 없거나 scope를 넘어 무시한 인용 수. 지표 보고에 쓴다. */
  readonly ignored: number;
}

export interface ListExpiredSessionCandidatesInput {
  readonly nowMs: number;
  readonly retentionDays: number;
  readonly limit: number;
}

/** 보존 정리의 읽기 전용 후보. */
export interface ExpiredSessionCandidate {
  readonly scopeKey: ScopeKey;
  readonly sessionId: string;
}

/** 단일 scope 보존 트랜잭션의 조건 입력. */
export interface PruneExpiredInput {
  readonly scopeKey: ScopeKey;
  readonly sessionIds: readonly string[];
  /** `last_used_at_ms ?? captured_at_ms`가 이 시각보다 작아야 삭제를 허용한다. */
  readonly cutoffAtMs: number;
}

/** pruneExpired의 결과. 호출자가 이에 따라 도메인 결과를 집계한다. */
export interface PruneExpiredRow {
  readonly prunedSessionIds: readonly string[];
}

/**
 * Reconciler가 한 번에 가져오는 상태 쪽 할 일. 모두 AppDb 테이블에서 도출하며 파일 존재 판단은 전혀 포함하지 않는다.
 * 파일 누락으로 생긴 할 일은 Reconciler가 §5.13의 디렉터리 나열과 이 결과의 합집합으로 얻는다.
 */
export interface ReconciliationWork {
  /** 아직 정리하지 않은 거버넌스 버전. 성공 냉각 우회를 허용한다. */
  readonly scopesNeedingGovernance: readonly ScopeKey[];
  /** consolidated_digest가 현재 선택 집합으로 계산한 inputDigest와 다른 scope. 정리 대기 상태다. */
  readonly scopesNeedingConsolidation: readonly ScopeKey[];
  /** 모든 활성 scope. Reconciler가 하나씩 파일 쪽 최소 검증을 한다(§5.6). */
  readonly activeScopes: readonly ScopeKey[];
  /** Reset은 제출되었지만 consolidated_digest가 비어 있어 파일 정리를 재시도해야 하는 scope. */
  readonly scopesNeedingFileCleanup: readonly ScopeKey[];
}
