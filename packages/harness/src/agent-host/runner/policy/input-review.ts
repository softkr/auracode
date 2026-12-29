import {
  reviewBlocks,
  type ContentSafetyReviewPort,
  type SafetyCheckResult,
} from '@mavis/shared/local-runtime-safety';
import { reviewBlocksInput } from '../input-safety.js';
import type { LocalRuntimeTurnRunnerInput } from '../../execution/executor.js';
import {
  measureReviewElapsedMs,
  SAFETY_REVIEW_SLOW_READ_MS,
  type ReviewOfflineWait,
} from '../output/output-safety-event-writer.js';

type InputReviewVariant = 'content' | 'network' | 'auth' | undefined;

/**
 * Transport retries allowed once the device came back from offline: the first
 * requests after a reconnect often fail while DNS / TLS are still settling.
 */
const RECOVERED_REVIEW_MAX_RETRIES = 3;
const RECOVERED_REVIEW_RETRY_BASE_MS = 500;

export type InputReviewObservers = [
  observe: (
    rejected: boolean,
    variant: InputReviewVariant,
    safetyReviewUnknown: boolean,
    result?: SafetyCheckResult,
  ) => void,
  // 입력 심사가 실패해 네트워크 철회로 갈 때만 호출한다: 이번 심사가 15초 넘게 걸렸는지 호출자에게 알린다.
  observeNetworkFailure: (slow: boolean) => void,
  // 심사가 반환하거나 예외를 던질 때 15초 넘게 걸렸으면 성공 여부와 관계없이 호출한다.
  observeSlowReview: () => void,
];

export interface InputReviewDeps {
  readonly reviewContent: ContentSafetyReviewPort;
  readonly offlineWait?: ReviewOfflineWait;
}

/**
 * Reviews the user input. A review that fails on transport while the device is
 * offline waits for the network and reviews the same input again, like an
 * output review does. After such a reconnect a few transport failures are
 * retried with backoff before the review gives up; returns whether the input
 * was rejected.
 */
export async function reviewInputText(
  input: LocalRuntimeTurnRunnerInput,
  reviewText: string,
  deps: InputReviewDeps,
  ...[observe, observeNetworkFailure, observeSlowReview]: InputReviewObservers
): Promise<boolean> {
  const retryNetworkFailure = deps.offlineWait
    ? createNetworkFailureRetry(deps.offlineWait, input.signal)
    : undefined;
  for (;;) {
    const startMs = Date.now();
    const startPerfMs = performance.now();
    const result = await reviewInputOnce(deps.reviewContent, reviewText);
    if (input.signal?.aborted) return false;
    const verdict = classifyInputReview(result, input.contentReviewRequired === true);
    // 느린 심사는 이번 심사 자체만 계산하며, 아래의 오프라인 대기와 시스템 절전 시간은 포함하지 않는다.
    const elapsedMs = measureReviewElapsedMs(startMs, startPerfMs);
    if (verdict.variant === 'network' && retryNetworkFailure) {
      const retry = await retryNetworkFailure();
      if (input.signal?.aborted) return false;
      if (retry) continue;
    }
    const slow = observeReviewElapsed(elapsedMs, observeSlowReview);
    if (verdict.variant === 'network') observeNetworkFailure(slow);
    observe(verdict.rejected, verdict.variant, result?.errorKind === 'api_error', result);
    reportInputReviewResolution(input, verdict.blocks);
    return verdict.rejected;
  }
}

export function reportInputReviewResolution(
  input: LocalRuntimeTurnRunnerInput,
  rejected: boolean,
): void {
  if (input.deferInputReviewResolution !== true) {
    input.onInputReviewResolved?.(rejected);
  }
}

/**
 * Decides whether a transport-failed review runs again: always after waiting
 * out an offline period, and a few times with backoff once a reconnect happened.
 */
function createNetworkFailureRetry(
  offlineWait: ReviewOfflineWait,
  signal?: AbortSignal,
): () => Promise<boolean> {
  let recovered = false;
  let recoveredRetries = 0;
  return async () => {
    if (await offlineWait.untilOnline()) {
      recovered = true;
      return true;
    }
    if (!recovered || recoveredRetries >= RECOVERED_REVIEW_MAX_RETRIES) return false;
    const delayMs = RECOVERED_REVIEW_RETRY_BASE_MS * 2 ** recoveredRetries;
    recoveredRetries += 1;
    return waitForBackoff(delayMs, signal);
  };
}

function waitForBackoff(delayMs: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, delayMs);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** One input review; undefined when it threw, which counts as a transport failure. */
async function reviewInputOnce(
  reviewContent: ContentSafetyReviewPort,
  text: string,
): Promise<SafetyCheckResult | undefined> {
  try {
    return normalizeInputReviewResult(await reviewContent(text, 300));
  } catch {
    return undefined;
  }
}

function normalizeInputReviewResult(result: SafetyCheckResult): SafetyCheckResult {
  // Input guides without text pass without interrupting the active attempt.
  return result.action === 'guide' && !result.guide_prompt?.trim()
    ? { pass: true, action: 'allow' }
    : result;
}

/** 심사가 반환(또는 예외)할 때 소요 시간을 본다: 15초 넘게 걸렸으면 먼저 느린 심사를 알린 뒤, 느렸는지를 호출자에게 넘긴다. */
function observeReviewElapsed(elapsedMs: number, observeSlowReview: () => void): boolean {
  const slow = elapsedMs >= SAFETY_REVIEW_SLOW_READ_MS;
  if (slow) observeSlowReview();
  return slow;
}

function classifyInputReview(
  result: SafetyCheckResult | undefined,
  authVariantEnabled: boolean,
): { readonly rejected: boolean; readonly blocks: boolean; readonly variant: InputReviewVariant } {
  if (!result) return { rejected: true, blocks: true, variant: 'network' };
  const rejected = reviewBlocksInput(result);
  return {
    rejected,
    blocks: reviewBlocks(result),
    variant: inputReviewVariant(rejected, result.errorKind, authVariantEnabled),
  };
}

function inputReviewVariant(
  rejected: boolean,
  errorKind: 'rejected' | 'api_error' | 'local_error' | 'auth_error' | undefined,
  authVariantEnabled: boolean,
): InputReviewVariant {
  if (!rejected) return undefined;
  if (errorKind === 'auth_error') return authVariantEnabled ? 'auth' : 'network';
  return errorKind === 'local_error' ? 'network' : 'content';
}
