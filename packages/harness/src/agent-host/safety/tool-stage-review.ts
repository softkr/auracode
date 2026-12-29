import type {
  HarnessSafetyConfig,
  SafetyCheck,
  SafetyMetricSink,
  SafetyPolicy,
  SafetyStage,
  ToolReviewStage,
} from './contracts.js';
import { createSafetyMetrics, type SafetyMetrics } from './observability.js';
import { boundedSafetyCheck, resolveSafetyPolicy, safetyRetryDelay } from './policy.js';

/**
 * 매개변수 심사가 통과시키지 않았을 때 모델에 주는 설명.
 *
 * 「실행 안 됨」이라고만 하면 안 된다: 모델이 이유를 파헤치다가 차단을 일으킨 원문(매개변수 속 변수 이름, 주석, 문자열)을
 * 다음 사고에 되풀이하는 일이 잦고, 그러면 사고도 똑같이 차단되어 매개변수 차단 한 번이 턴 전체 철회가 된다. 그래서 여기서는 콘텐츠 정책 차단임을 밝히고
 * 매개변수를 되풀이하지 말라고 요구한다. 문구는 모델 대상이며 차단 단어를 쓰지 않는다.
 */
export const TOOL_CALL_NOT_EXECUTED =
  'This tool call was blocked by the content safety policy and did not run. ' +
  'Do not repeat or quote its arguments in your reply or reasoning. ' +
  'Rewrite the call another way, for example with different identifiers or wording.';
/** 결과가 차단되었을 때 모델에 주는 설명. 이유는 위와 같다: 콘텐츠 정책 차단임을 밝히고 내용은 되풀이하지 않는다. */
export const TOOL_RESULT_UNAVAILABLE =
  'This tool result was blocked by the content safety policy. ' +
  'The call ran, but its output cannot be shown. Do not try to reconstruct it; ' +
  'take a different approach.';

/**
 * Tool-stage review run by the harness. `block`, `regenerate` and an `unavailable`
 * verdict that outlives the retries all fail closed: tool arguments and results have no
 * model output to regenerate, and executing replacement arguments would run a call the
 * model never made.
 */
export type ToolContentReviewOutcome = 'pass' | 'blocked' | 'unavailable';

export interface ToolContentReview {
  /** `tool-args`, after the permission gate: whether the call may run. */
  allowsArgs(args: unknown, signal: AbortSignal): Promise<boolean>;
  /** `tool-result`, after the Plugin PostToolUse hooks: whether the result may reach the model. */
  allowsResult(result: unknown, signal: AbortSignal): Promise<boolean>;
  /** Optional detailed verdict so callers can tell a content block from an unavailable review service. */
  readonly reviewArgs?: (args: unknown, signal: AbortSignal) => Promise<ToolContentReviewOutcome>;
  readonly reviewResult?: (
    result: unknown,
    signal: AbortSignal,
  ) => Promise<ToolContentReviewOutcome>;
  /**
   * Counts a PTC child call whose stage was deliberately not sent for review.
   * Optional so a Host test double only has to implement the two checks.
   */
  readonly childCallSkipped?: (stage: ToolReviewStage) => void;
}

export interface ToolContentReviewOptions {
  readonly check: SafetyCheck;
  readonly safety?: HarnessSafetyConfig;
  readonly metrics?: SafetyMetricSink;
  /** Backoff before a retry; defaults to a random 0–5 s delay. */
  readonly retryDelay?: (signal: AbortSignal) => Promise<void>;
}

interface StageRunner {
  readonly check: SafetyCheck;
  readonly policy: SafetyPolicy;
  readonly metrics: SafetyMetrics;
  readonly retryDelay: (signal: AbortSignal) => Promise<void>;
}

/** `undefined` when the policy enables no tool stage, so no hook is installed. */
export function createToolContentReview(
  options: ToolContentReviewOptions,
): ToolContentReview | undefined {
  const policy = resolveSafetyPolicy(options.safety?.policy);
  const argsEnabled = policy.enabledStages.includes('tool-args');
  const resultEnabled = policy.enabledStages.includes('tool-result');
  if (!argsEnabled && !resultEnabled) return undefined;
  const runner: StageRunner = {
    check: options.check,
    policy,
    metrics: createSafetyMetrics(options.metrics, options.safety?.host),
    retryDelay: options.retryDelay ?? safetyRetryDelay,
  };
  const reviewArgs = async (
    args: unknown,
    signal: AbortSignal,
  ): Promise<ToolContentReviewOutcome> =>
    !argsEnabled ? 'pass' : evaluateStage(runner, 'tool-args', serializeToolContent(args), signal);
  const reviewResult = async (
    result: unknown,
    signal: AbortSignal,
  ): Promise<ToolContentReviewOutcome> =>
    !resultEnabled
      ? 'pass'
      : evaluateStage(runner, 'tool-result', serializeToolContent(result), signal);
  return {
    allowsArgs: async (args, signal) => (await reviewArgs(args, signal)) === 'pass',
    allowsResult: async (result, signal) => (await reviewResult(result, signal)) === 'pass',
    reviewArgs,
    reviewResult,
    // Only a stage this policy enables could have reviewed the child call.
    childCallSkipped: (stage) => {
      if (stage === 'tool-args' ? argsEnabled : resultEnabled)
        runner.metrics.childCallSkipped(stage);
    },
  };
}

async function evaluateStage(
  runner: StageRunner,
  stage: SafetyStage,
  content: string | undefined,
  signal: AbortSignal,
): Promise<ToolContentReviewOutcome> {
  if (content === undefined) return 'unavailable';
  for (let attempt = 0; !signal.aborted; attempt += 1) {
    const verdict = await boundedSafetyCheck(
      runner.check,
      { stage, content },
      signal,
      runner.policy.timeoutMs,
    );
    if (signal.aborted) return 'unavailable';
    runner.metrics.check(stage, verdict.kind);
    if (verdict.kind !== 'unavailable') {
      return verdict.kind === 'pass' ? 'pass' : 'blocked';
    }
    if (attempt >= runner.policy.maxRetries) {
      runner.metrics.unavailable(stage);
      return 'unavailable';
    }
    await runner.retryDelay(signal);
  }
  return 'unavailable';
}

/** v1 content: a string as is, anything else as JSON; unserializable content fails closed. */
function serializeToolContent(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return undefined;
  }
}
