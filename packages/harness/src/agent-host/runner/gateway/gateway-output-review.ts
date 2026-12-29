/**
 * 게이트웨이 모드 runner의 호스트 출력 심사 어댑터: 요청이 모델 게이트웨이 심사를 거치지 않는 호스트(클라우드 CHS 등)를 위해 agent-core의
 * 메인 대화 출력 마무리 지점에서 심사 포트(`/api/v1/harness/check`)를 호출하고, 불허 결론을 통일된
 * `ContentReviewError`(action=2 차단, action=4 안내 문구와 함께 재전송)로 바꿔 agent-core와
 * `GatewayTurnRunner`가 같은 단일 단계 재전송과 문장 단위 철회 마무리를 함께 쓰게 한다.
 *
 * - 메인 대화 턴이 만든 사고(ThinkingContent)와 본문(MessageOutput)만 심사하며, 보조 압축 요청은 여기를 거치지 않는다.
 * - 심사가 결론을 주지 않으면(시간 초과, 네트워크 오류, 2xx 아님, 서비스 이상, 포트 예외) 허용한다(fail-open).
 *   `cloud-safety-gate`와 같다.
 * - Replace는 안내 문구와 함께 재생성으로 처리한다(클라우드는 고정 답변을 쓰지 않음).
 * - 심사마다 `safety_check_total{stage=thinking|output, verdict, host}`에 센다. 결론이 없는 심사는
 *   `verdict=unavailable`로 기록하며, 허용하고 차단하지 않으므로 `safety_unavailable_total`은 보고하지 않는다.
 */

import type {
  ContentReviewError,
  ContentReviewTurnOptions,
} from '@mavis/agent-core/pi-turn-runner';
import {
  dialogReviewUnavailable,
  SAFETY_SCENE,
  type ContentSafetyReviewPort,
  type SafetyCheckResult,
} from '@mavis/shared/local-runtime-safety';

import type {
  HarnessSafetyConfig,
  SafetyMetricSink,
  SafetyStage,
  SafetyVerdict,
} from '../../safety/contracts.js';
import { createSafetyMetrics } from '../../safety/observability.js';
import { resolveSafetyPolicy, withSafetyTimeout } from '../../safety/policy.js';

const CONTENT_ACTION_BLOCK = 2;
const CONTENT_ACTION_REGENERATE = 4;
const CONTENT_ERROR_CODE = 50201;
const CONTENT_ERROR_MESSAGE = 'content unavailable';
const REVIEW_TIMED_OUT: SafetyCheckResult = { pass: false, errorKind: 'local_error' };

export interface GatewayOutputReviewOptions {
  readonly review: ContentSafetyReviewPort;
  readonly defaultGuidePrompt: string;
  readonly contentSafety?: HarnessSafetyConfig;
  readonly logger?: {
    warn?(fields: Record<string, unknown>, message: string): void;
  };
  readonly sessionId?: string;
  readonly turnId?: string;
  readonly metricsClient?: SafetyMetricSink;
  readonly host?: 'cloud' | 'desktop';
}

export function createGatewayOutputReview(
  options: GatewayOutputReviewOptions,
): NonNullable<ContentReviewTurnOptions['reviewResponse']> {
  if (typeof options.defaultGuidePrompt !== 'string' || options.defaultGuidePrompt.trim() === '') {
    throw new Error('gateway_output_review_default_guide_prompt_missing');
  }
  const policy = resolveSafetyPolicy(options.contentSafety?.policy);
  const metrics = createSafetyMetrics(
    options.metricsClient,
    options.host ?? options.contentSafety?.host,
  );
  return async ({ stage, content }): Promise<ContentReviewError | undefined> => {
    if (content.trim() === '' || !policy.enabledStages.includes(stage)) return undefined;
    const scene = stage === 'thinking' ? SAFETY_SCENE.ThinkingContent : SAFETY_SCENE.MessageOutput;
    const result = await reviewText(content, scene, policy.timeoutMs, options);
    metrics.check(stage as SafetyStage, verdictOf(result));
    return result === undefined ? undefined : toContentReviewError(result, scene, options);
  };
}

async function reviewText(
  text: string,
  scene: typeof SAFETY_SCENE.ThinkingContent | typeof SAFETY_SCENE.MessageOutput,
  timeoutMs: number,
  options: GatewayOutputReviewOptions,
): Promise<SafetyCheckResult | undefined> {
  try {
    return await withSafetyTimeout(options.review(text, scene), timeoutMs, REVIEW_TIMED_OUT);
  } catch (error) {
    options.logger?.warn?.(
      {
        ...logFields(options, scene),
        error: error instanceof Error ? error.message : String(error),
      },
      '[content-safety] gateway output review failed open',
    );
    return undefined;
  }
}

function logFields(options: GatewayOutputReviewOptions, scene: number): Record<string, unknown> {
  return {
    ...(options.sessionId ? { session_id: options.sessionId } : {}),
    ...(options.turnId ? { turn_id: options.turnId } : {}),
    scene,
  };
}

/**
 * 결론 없음 판정은 공유 `dialogReviewUnavailable`를 재사용한다. `dialogVerdictKind`와의 유일한 의도적 차이는
 * `Replace`에 `suggestion`이 없어도 `regenerate`로 기록한다는 점이다(클라우드는 고정 답변을 쓰지 않고 항상 기본 안내 문구로 재생성 처리).
 */
function verdictOf(result: SafetyCheckResult | undefined): SafetyVerdict['kind'] {
  if (result === undefined) return 'unavailable';
  if (result.pass) return 'pass';
  if (dialogReviewUnavailable(result)) return 'unavailable';
  return result.action === 'guide' || result.action === 'replace' ? 'regenerate' : 'block';
}

function toContentReviewError(
  result: SafetyCheckResult,
  scene: number,
  options: GatewayOutputReviewOptions,
): ContentReviewError | undefined {
  if (result.pass) return undefined;
  if (dialogReviewUnavailable(result)) {
    options.logger?.warn?.(
      { ...logFields(options, scene), error_kind: result.errorKind },
      '[content-safety] gateway output review unavailable, allowing the reply',
    );
    return undefined;
  }
  if (result.action === 'guide' || result.action === 'replace') {
    const guidePrompt = result.guide_prompt?.trim()
      ? result.guide_prompt
      : options.defaultGuidePrompt;
    return {
      code: CONTENT_ERROR_CODE,
      action: CONTENT_ACTION_REGENERATE,
      guidePrompt,
      message: CONTENT_ERROR_MESSAGE,
    };
  }
  return {
    code: CONTENT_ERROR_CODE,
    action: CONTENT_ACTION_BLOCK,
    message: CONTENT_ERROR_MESSAGE,
  };
}
