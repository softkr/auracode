import type { SafetyScene } from '@mavis/shared/local-runtime-safety';

/** A substring that must not be written, and where it sits in the text that was submitted. */
interface WriteReviewHit {
  /** The exact characters that must not reach storage. */
  readonly fragment: string;
  /** 0-based character offset of `fragment` inside the reviewed text; the message counts from 1. */
  readonly index: number;
  readonly length: number;
  readonly scene: SafetyScene;
  /**
   * False when narrowing could not shrink the window to a minimal span (probe budget spent, the
   * service went quiet mid-way, or narrowing itself failed). Such a window is reported as a
   * range. Either way the location is only reported to the writer; nothing is stored.
   */
  readonly located: boolean;
}

/**
 * Why a review produced no verdict; none of these is a statement about the content.
 * `deadline`: the caller's `until` passed before the review answered.
 */
type WriteReviewDegradedReason =
  | 'api_error'
  | 'local_error'
  | 'auth_error'
  | 'deadline';

type WriteReviewOutcome =
  | { readonly kind: 'allow' }
  /**
   * The review service could not answer (timeout, network, 5xx or auth).
   * The write goes on: an outage must not freeze the ledger, which Bunny needs in order to
   * keep working at all. The caller records it so a degraded write is never silent.
   */
  | { readonly kind: 'allow-degraded'; readonly reason: WriteReviewDegradedReason }
  | { readonly kind: 'block'; readonly hit: WriteReviewHit };

interface WriteReviewCheckOptions {
  /**
   * False judges only: a refusal is reported as the whole text, with no narrowing calls. For a
   * review nobody can act on a location from (a compactor operation that is dropped anyway).
   */
  readonly locate?: boolean;
  /**
   * `checkAll` only. Once this settles, a text still without an answer is let through as
   * `allow-degraded` (`deadline`) instead of being waited for, each text on its own: a verdict
   * that is already in still counts. Every text is still reviewed: reviews already sent run to
   * their end, and texts still queued are sent afterwards under the same concurrency cap. A
   * refusal arriving after the caller stopped waiting goes to `onLateRefusal`. Implies
   * `locate: false`: a review left behind must not narrow in the background. Must not reject.
   */
  readonly until?: Promise<unknown>;
  /**
   * `checkAll` with `until` only: a text the deadline let through came back refused. `index` is
   * its position in `texts`; the caller hides whatever it wrote from that text.
   */
  readonly onLateRefusal?: (index: number) => void;
}

/** One reviewed field of a write, and what the refusal message calls it. */
interface WriteReviewField {
  readonly text: string;
  readonly label: string;
}

export interface WriteReviewGate {
  check(text: string, options?: WriteReviewCheckOptions): Promise<WriteReviewOutcome>;
  /** Throws `WriteReviewBlockedError` when the text must not be written; resolves otherwise. */
  assertWritable(text: string, label: string): Promise<void>;
  /**
   * Reviews every field of one write together, at most `MAX_REVIEWS_IN_FLIGHT` at a time, and
   * throws for the first refused field in the given order, so the wait is about one review
   * rather than one per field. Resolves when every field may be written.
   */
  assertAllWritable(fields: readonly WriteReviewField[]): Promise<void>;
  /** `check` over several texts with the same concurrency cap; outcomes in input order. */
  checkAll(
    texts: readonly string[],
    options?: WriteReviewCheckOptions,
  ): Promise<readonly WriteReviewOutcome[]>;
}

/** Thrown instead of writing, so a blocked text leaves no partial row behind. */
export class WriteReviewBlockedError extends Error {
  readonly code = 'WRITE_REVIEW_BLOCKED';
  /**
   * Where the refused text sits. Kept for the caller and for tests, but non-enumerable: an
   * error serializer or `JSON.stringify` must not carry `fragment` into a log line, an HTTP
   * body or a tool result that is replayed to the model.
   */
  declare readonly hit: WriteReviewHit;
  constructor(
    /** What was being written, in the caller's words: `working_state add`, `context.md`. */
    readonly label: string,
    hit: WriteReviewHit,
  ) {
    super(blockedMessage(label, hit));
    Object.defineProperty(this, 'hit', { value: hit, enumerable: false, writable: false });
    this.name = 'WriteReviewBlockedError';
  }
}

/**
 * What the caller reads. It never repeats the refused characters, nor any part of them: the
 * message goes back into the model's context (tool result) or onto the settings page, and
 * echoing the text would put it exactly where the review exists to keep it out. Position,
 * length are enough to find it in the caller's own input.
 */
function blockedMessage(label: string, hit: WriteReviewHit): string {
  const where = !hit.located
    ? `위치: 정확히 특정하지 못했습니다. ${hit.index + 1}번째 문자부터 ${hit.length}자 안에 문제가 있습니다`
    : `위치: ${hit.index + 1}번째 문자부터, 길이 ${hit.length}`;
  return [
    `${label}을(를) 기록하지 않았습니다. 쓰기 전 콘텐츠 심사를 통과하지 못했습니다.`,
    where,
    '이 기록은 전혀 쓰이지 않았고 일부만 쓰이지도 않았습니다. 해당 부분의 표현을 중립적이고 개괄적인 말로 바꾼 뒤 다시 시도하세요.',
    '거부된 내용을 그대로 반복하지 마세요.',
  ].join('\n');
}
