/**
 * User-language detection for localizing user-facing daemon output.
 *
 * # Why this exists
 *
 * Multiple daemon subsystems generate user-visible strings without going through an LLM (permission
 * decision reasons, team-plan engine notifications, etc.). Hardcoding English biases the UX for
 * English speakers; hardcoding Korean biases the other way. This helper inspects recent user
 * messages and returns a coarse locale hint that callers can use to pick a localized template.
 *
 * # Scope
 *
 * Coarse classification only — `ko` (Korean), `en` (English-like), or `unknown` (insufficient
 * signal). Callers must default to English when the hint is `unknown` to preserve backward
 * compatibility.
 *
 * # Heuristic
 *
 * Count Hangul characters across the latest user messages. If the Hangul ratio is high enough (>= 20%
 * of non-whitespace characters), classify as `ko`. Otherwise classify as `en` when at least one
 * Latin letter is present, and `unknown` when there is no actionable signal (empty/only
 * symbols/numbers).
 *
 * The threshold is intentionally low — even a single Korean instruction meaning "add Chinese
 * support to the feature above" wins over an English-heavy conversation, because the most recent
 * user instruction reflects current intent better than the long tail of prior turns.
 *
 * The classifier is **not** language detection in the linguistic sense — it is a one-bit signal:
 * "produce the Korean template or the English template?". Treat any other language as `unknown`.
 */

import type { AgentMessageProtocol } from '@mavis/agent-core/protocol/agent-message';

/** Coarse user-language hint for picking localized templates. */
export type UserLocaleHint = 'ko' | 'en' | 'unknown';

/** Hangul syllables and jamo (global, for ratio scan). */
const HANGUL_REGEX_GLOBAL = /\p{Script=Hangul}/gu;
const LATIN_LETTER_REGEX = /[A-Za-z]/;

/** Hangul ratio threshold for classifying as `ko`. */
const HANGUL_RATIO_THRESHOLD = 0.2;

/**
 * Detect coarse user language from a single string.
 *
 * Returns `unknown` for empty input or input that is entirely whitespace /
 * symbols / numbers.
 */
export function detectTextLocale(text: string): UserLocaleHint {
  if (typeof text !== 'string') return 'unknown';
  const trimmed = text.trim();
  if (trimmed.length === 0) return 'unknown';

  // Strip whitespace before counting so the ratio reflects actual content.
  const compact = trimmed.replace(/\s+/g, '');
  if (compact.length === 0) return 'unknown';

  const hangulMatches = compact.match(HANGUL_REGEX_GLOBAL);
  const hangulCount = hangulMatches ? hangulMatches.length : 0;
  const hangulRatio = hangulCount / compact.length;

  if (hangulRatio >= HANGUL_RATIO_THRESHOLD) return 'ko';
  if (LATIN_LETTER_REGEX.test(compact)) return 'en';
  return 'unknown';
}

/**
 * Detect coarse user language from a list of recent user messages.
 *
 * Strategy: scan the most-recent messages first; the first message that
 * yields a non-`unknown` verdict wins. This privileges the latest user
 * instruction over earlier turns.
 *
 * `messages` should contain only USER messages (or messages where the
 * `role` field is undefined and `msg_content` is treated as raw user
 * input). Callers should already filter assistant/tool messages so they
 * do not pollute the heuristic.
 *
 * Returns `unknown` when no message provides a usable signal.
 */
export function detectMessagesLocale(
  messages: ReadonlyArray<AgentMessageProtocol> | undefined,
): UserLocaleHint {
  if (!messages || messages.length === 0) return 'unknown';

  // Iterate newest-first. Callers typically pass messages in
  // recency order; we explicitly reverse to handle either input
  // direction (oldest-first DB rows OR newest-first peek output).
  // Cheaper: walk both ends and pick the most-recent non-empty one.
  // We accept the simplicity of reversing here — message context is
  // bounded to <10 entries per classifier call.
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m) continue;
    const content = m.msg_content;
    if (!content) continue;
    const verdict = detectTextLocale(content);
    if (verdict !== 'unknown') return verdict;
  }
  return 'unknown';
}
