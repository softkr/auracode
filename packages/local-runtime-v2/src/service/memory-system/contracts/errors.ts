export type MemoryFailureReason =
  | 'scope-unresolved'
  | 'session-source-unavailable'
  | 'stale-input'
  | 'redaction-failed'
  /** 모델 서비스 환경 장애(네트워크, 잔액과 할당량, 속도 제한, 5xx, 인증, 시간 초과, 취소). 세션 내용과 무관하다. */
  | 'model-unavailable'
  /** 모델이 이번 요청을 거부했거나 완료할 수 없으며 환경 장애가 아닌 경우(4xx 요청 오류, 콘텐츠 차단, 식별할 수 없는 오류). */
  | 'model-request-failed'
  | 'model-invalid-output'
  | 'agent-limit-exceeded'
  | 'size-limit-exceeded'
  | 'store-unavailable'
  | 'view-render-failed'
  | 'view-io-failed'
  | 'view-path-unsafe'
  | 'content-not-found'
  | 'invalid-query';
