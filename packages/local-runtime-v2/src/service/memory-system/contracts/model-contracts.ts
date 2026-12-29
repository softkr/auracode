/**
 * 모델 계층 계약(§2.4, §5.4): 정규화한 History 스냅샷과 세 종류 모델 작업의 입출력.
 *
 * `storage-contracts.ts`와 같은 구조다: `contracts.ts`에서 분리한 단일 주제 계약 파일이며,
 * 소비자는 계속 `contracts.js`에서 일괄 import하고 이 파일은 별도의 공개 진입점이 아니다.
 */
import type { MemoryReasoningEffort } from '@mavis/config';
import type { LLMMetricErrorKind } from '@mavis/shared/llm-error-classifier';
import type { MemoryFailureReason } from './errors.js';

// ---------------------------------------------------------------------------
// 2.4 History와 추출 결정성
// ---------------------------------------------------------------------------
/** SessionMemorySource가 반환하는 정규화한 History 스냅샷. 추출의 유일한 입력이다. */
export interface MemoryHistorySnapshotV1 {
  /** SessionSystem이 할당한 안정적인 세션 식별자. History를 읽고 미러 파일 이름을 짓는 데 쓴다. */
  readonly sessionId: string;
  /** 세션 생성 시각. scope의 reset_at_ms와 비교해 현재 기억 시대에 속하는지 판단한다. */
  readonly sessionCreatedAtMs: number;
  /** SessionSystem의 세션 리비전 번호. 조건부 제출에 써서 이전 결과가 새 내용을 덮어쓰지 않게 한다. */
  readonly sourceRevision: string;
  /** 세션 내용이 마지막으로 바뀐 시각. 정렬과 관측에만 쓰며 조건부 제출 판단에는 참여하지 않는다. */
  readonly sourceUpdatedAtMs: number;
  /** §2.4에 따라 정규화, 민감정보 제거 후 token 예산 안으로 잘라낸 이벤트. 시간 오름차순이다. */
  readonly events: readonly MemoryHistoryEventV1[];
}

export interface MemoryHistoryEventV1 {
  /** 안정적인 이벤트 ID. 정렬, 중복 제거, 장애 위치 파악에 쓴다. */
  readonly eventId: string;
  /** 논리 이벤트 순번. §2.4 2단계 정렬에 쓴다. */
  readonly sequence: number;
  readonly role: 'user' | 'assistant' | 'tool';
  readonly kind: 'text' | 'tool-result';
  /** 민감정보를 제거한 UTF-8 텍스트. 줄바꿈은 LF로 통일한다. */
  readonly content: string;
}

// ---------------------------------------------------------------------------
// 5.4 모델 호출 계약
// ---------------------------------------------------------------------------
/** 모델 호출의 통일 결과 래퍼. */
export type MemoryModelResult<T> =
  | { readonly status: 'ok'; readonly output: T }
  /** 상류 속도 제한. retryAtMs가 있으면 Reconciler는 그 시각 전까지 모델 작업을 다시 시작하지 않는다. */
  | { readonly status: 'rate-limited'; readonly retryAtMs?: number }
  /** 호출 중에 계약이 바뀌어 이번 결과는 무효이며 디스크에 쓰지 않는다. */
  | { readonly status: 'stale-contract' }
  | {
      readonly status: 'failed';
      readonly reason: MemoryFailureReason;
      /**
       * 하위 모델 오류의 종류. 현재는 정리가 `model-unavailable`일 때만 제공하며, 정리는 이를 보고 초안을
       * 다음 이어 실행까지 남길 수 있는지 판단한다(할당량, 잔액, 과부하, 네트워크, 시간 초과는 가능, 인증과 취소는 불가).
       */
      readonly errorKind?: LLMMetricErrorKind;
    };

/** 현재 적용 중인 모델 호출 스냅샷과 영속 산출물 계약. */
export interface ResolvedModelContract {
  /** prompt 해시를 포함하며 진행 중인 모델 호출의 검증에만 쓴다. */
  readonly contractId: string;
  /** prompt 해시를 포함하지 않는다. 과거 문서 digest와 정리 기준선의 호환 판단에 참여한다. */
  readonly artifactContractId: string;
  /** 설정에서 지정한 모델(§2.3). 설정하지 않았으면 런타임 기본 모델의 해석 결과다. */
  readonly modelName: string;
  /** 설정에서 지정한 추론 강도(§2.3). 기존 산출물의 호환성에는 영향이 없다. */
  readonly reasoningEffort: MemoryReasoningEffort;
  /** Prompt 내용 해시. 같은 입력이 같은 모델 입력 바이트를 만들도록 보장한다(§2.4). */
  readonly promptSha256: string;
  readonly outputSchemaVersion: 3;
  /** 모델에 등록된 전체 컨텍스트 창. 출력 예산이나 로컬 입력 한도를 빼지 않은 값이다. */
  readonly contextWindow: number;
  readonly maxInputTokens: number;
  readonly maxOutputTokens: number;
}

/** 추출 모델의 입력. source_digest는 세션 신원, 출처 리비전, 산출물 계약으로 계산한다. */
export interface CaptureModelInputV1 {
  readonly contractId: string;
  readonly snapshot: MemoryHistorySnapshotV1;
  /** 해당 세션의 현재 망각 규칙 전문. 규칙이 없으면 undefined. source_digest에는 참여하지 않는다(§2.4). */
  readonly forgetRules: string | undefined;
  /**
   * 해당 세션의 이전 버전 기억 문서 본문. 첫 추출이거나 지난번이 빈 결과면 undefined.
   * 긴 세션을 다시 추출할 때는 예산 안의 최신 기록만 보이므로, 이전 문서가 있어야 초기 결론이 잘라내기와 함께 사라지지 않는다(§5.5).
   */
  readonly previousDocument: string | undefined;
  /** 문서 하나의 출력 바이트 상한. config.maxSessionDocBytes에서 가져온다. */
  readonly maxDocBytes: number;
  readonly signal: AbortSignal;
}

/** 게이트웨이가 저장 계층에 넘기는 문서: 추출의 세 필드는 결정적으로 조립하고, 마이그레이션은 본문을 그대로 반환한다. */
export interface CaptureModelOutputV1 {
  /** §6.2 세션 기억 문서 본문(frontmatter는 제외하며 서비스가 조립한다). 빈 문자열은 저장할 만한 내용이 없음을 뜻한다. */
  readonly document: string;
}

/** INIT / INCREMENTAL 정리의 입력. gateway가 이에 따라 작업 디렉터리 안에서 내부 정리 agent를 구동한다(§5.6). */
export interface ConsolidationEditInputV1 {
  readonly mode: 'INIT' | 'INCREMENTAL';
  readonly contractId: string;
  /** file-store가 할당한 작업 디렉터리 절대 경로. agent의 읽기/쓰기 경계다. */
  readonly workDir: string;
  /** 지난 성공 기준선 대비 변경 사실. 프로그램이 §5.6 1단계에 따라 합성한다. 개요는 agent의 첫 브리핑에 넣고, 줄 단위 diff는 작업 디렉터리의 changes.md에 둔다. */
  readonly changes: {
    readonly addedSessionIds: readonly string[];
    readonly updatedSessionIds: readonly string[];
    readonly removedSessionIds: readonly string[];
    readonly addedNotePaths: readonly string[];
    readonly updatedNotePaths: readonly string[];
    readonly removedNotePaths: readonly string[];
    /** 산출물 파일에 기준선 diff(권위 있는 수정)가 있으면 true. 판단 규칙 8에 해당한다. */
    readonly artifactsModified: boolean;
    /** 이번 회차 밖의 출처 중 망각 규칙이 바뀐 세션. 규칙 파일은 작업 디렉터리에 있으며 걸리는 내용은 제거해야 한다. */
    readonly forgetRuleSourceIds: readonly string[];
  };
  readonly maxIndexBytes: number;
  /** Publication limit; the gateway uses 80% for prompting and the service validates this limit. */
  readonly maxSummaryTokens: number;
  /** 이번 실행의 물리 모델 요청 상한(압축과 재시도 모두 포함). config.maxConsolidationAgentTurns에서 가져온다. */
  readonly maxRequests: number;
  /** 지난번 모델 서비스 장애로 중단된 정리를 이어 실행한다: 작업 디렉터리의 두 초안에는 지난번에 끝낸 수정이 이미 들어 있다. */
  readonly resumed?: boolean;
  readonly signal: AbortSignal;
}

/** 파일 정리의 완료 표시. 결과는 작업 디렉터리 내용이 기준이며 이 타입은 본문을 담지 않는다. */
export interface ConsolidationEditOutputV1 {
  readonly completed: true;
}

/** 마이그레이션 모델의 입력. 이전 파일 하나를 세션 기억 문서 하나로 추출하며, 서비스가 파일별로 반복 호출한다. */
export interface LegacyMigrationModelInputV1 {
  readonly contractId: string;
  readonly source: {
    /** 이전 기억 원본 파일의 상대 경로. 합성 Session ID `legacy:<sourceFile>`에 들어간다. */
    readonly sourceFile: string;
    readonly content: string;
    /** 사용자가 직접 쓴 user.md에서 온 경우 true. 모델은 이를 보고 "사용자 선호" 소절에 넣고 원문 인용을 남긴다(§8.2). */
    readonly userAuthored: boolean;
  };
  /** 마이그레이션 문서의 출처 agent 표기. */
  readonly agentName: string;
  /** 문서 하나의 출력 바이트 상한. config.maxSessionDocBytes에서 가져온다. */
  readonly maxDocBytes: number;
  readonly signal: AbortSignal;
}
