export interface SafetyCheckResult {
  readonly pass: boolean;
  readonly action?: 'allow' | 'reject' | 'replace' | 'guide';
  /** Model-only instruction; never project into user-visible events. */
  readonly guide_prompt?: string;
  /** Keep retries on V2 after a streaming-window V2 transport failure. */
  readonly retryWithV2?: boolean;
  readonly reason?: string;
  readonly suggestion?: string;
  readonly errorKind?: 'rejected' | 'api_error' | 'local_error' | 'auth_error';
}

export const SAFETY_SCENE = {
  MessageOutput: 1,
  StreamChunk: 2,
  ThinkingContent: 3,
  ConfigField: 205,
  UserInput: 300,
} as const;

export type SafetyScene = (typeof SAFETY_SCENE)[keyof typeof SAFETY_SCENE];

/** Review capability shared by v2 business owners. */
export type ContentSafetyReviewPort = (
  content: string,
  scene: SafetyScene,
) => Promise<SafetyCheckResult>;

export function reviewBlocks(result: SafetyCheckResult): boolean {
  return !result.pass && result.errorKind !== 'api_error';
}

/**
 * Dialog review (user input, assistant output, thinking) fails closed: a review that
 * gave no verdict blocks like a rejection, `api_error` included. Other callers keep
 * `reviewBlocks`.
 */
export function dialogReviewBlocks(result: SafetyCheckResult): boolean {
  return !result.pass;
}

/** The review service gave no verdict: transport, auth or gateway failure. */
export function dialogReviewUnavailable(result: SafetyCheckResult): boolean {
  return (
    !result.pass &&
    (result.errorKind === 'local_error' ||
      result.errorKind === 'auth_error' ||
      result.errorKind === 'api_error')
  );
}
