/**
 * 게이트웨이 모드의 단일 호출 runner: Host가 로컬 심사 포트를 주지 않으면(데스크톱) `LocalAgentTurnRunner`가 이번 턴을 여기에 넘긴다.
 * 호스팅 모델의 콘텐츠 심사는 모델 게이트웨이에서 끝나므로, 여기서는 Pi를 직접 호출하고 게이트웨이의 반려 결과만 철회, 고정 답변,
 * 차단된 건만 삭제하는 흐름에 연결한다(`gateway-settlement.ts` 참고).
 */
import type {
  ContentReviewTurnOptions,
  LLMModelConfig,
  PiAfterLlmCallHook,
  PiEventWriter,
  PiTurnRunnerLogger,
  PiTurnRunnerOptions,
  RunTurnInput,
  RunTurnResult,
} from '@mavis/agent-core/pi-turn-runner';
import { getRuntimeBuildEnv } from '@mavis/config';
import type { ContentSafetyReviewPort } from '@mavis/shared/local-runtime-safety';

import type { HarnessSafetyConfig } from '../../safety/contracts.js';
import type {
  LocalRuntimeTurnRunnerInput,
  LocalRuntimeTurnToolContext,
} from '../../execution/executor.js';
import { readPtcChildTools } from '../../execution/ptc/catalog.js';
import { DEFAULT_OUTPUT_REVISION_INSTRUCTION } from '../../preparation/config/prompt-templates.js';
import { isInputSafetyDecisionFor } from '../input-safety.js';
import { withLlmResponseIdentifierLogging } from '../observability/llm-response-identifiers.js';
import {
  hasSendToUserTool,
  SendToUserDisplayProjectionWriter,
} from '../output/send-to-user-display-projection.js';
import {
  chainedResolveMissingTool,
  deferredToolDirectCallWiring,
} from '../policy/deferred-tool-direct-call-policy.js';
import { directPtcChildCallWiring } from '../ptc-direct-call-wiring.js';
import {
  appendCancelledTurn,
  combineAbortSignals,
  isTerminalStatus,
  missingTurnToolMessage,
  requireToolContext,
  toPiRunTurnInput,
  withTurnEventReporter,
  type LocalAgentTurnRunnerResult,
  type LocalPiTurnRunner,
} from '../turn-runner-support.js';
import { GatewayOutputEventWriter } from './gateway-output-event-writer.js';
import { createGatewayOutputReview } from './gateway-output-review.js';
import {
  buildGatewayRunnerResult,
  createGatewayRunnerState,
  onContentRejected,
  settleGatewayTurn,
  type GatewayRunnerState,
} from './gateway-settlement.js';

type PiRunTurnInput = RunTurnInput<LocalRuntimeTurnToolContext>;

/** 게이트웨이 모드에 필요한 runner 능력. `LocalAgentTurnRunner`가 생성할 때 넘긴다. */
export interface GatewayTurnDependencies {
  readonly piRunner: LocalPiTurnRunner;
  /** 게이트웨이가 안내 문구와 함께 재생성을 요구할 때, 같은 모델 호출을 다시 보내는 최대 횟수. */
  readonly maxRegenerations: number;
  /** 요청이 모델 게이트웨이 심사를 거치지 않을 때(클라우드), 메인 대화 답변 마무리에 쓰는 프로세스 내 출력 심사 포트. */
  readonly reviewOutput?: ContentSafetyReviewPort;
  readonly contentSafety?: HarnessSafetyConfig;
  readonly logger?: PiTurnRunnerLogger;
  /** PTC 직접 호출과 출력 심사의 계측 출구. 로컬 심사 분기가 쓰는 것과 같다. */
  readonly metricsClient?: PiTurnRunnerOptions['metricsClient'];
  readonly prepareContextUsageAttempt: (
    input: LocalRuntimeTurnRunnerInput,
    llm: LLMModelConfig,
    eventWriter: PiEventWriter,
  ) => { readonly llm: LLMModelConfig; readonly eventWriter: PiEventWriter } | undefined;
}

interface GatewayTurnScope {
  readonly input: LocalRuntimeTurnRunnerInput;
  readonly toolContext: LocalRuntimeTurnToolContext;
  readonly observedLlm: LLMModelConfig;
  readonly state: GatewayRunnerState;
  readonly writer: GatewayOutputEventWriter;
  readonly turnAbort: AbortController;
  readonly observation: { regenerations: number };
  readonly acceptance: InputAcceptance;
}

export class GatewayTurnRunner {
  constructor(private readonly deps: GatewayTurnDependencies) {}

  async runTurnCore(
    input: LocalRuntimeTurnRunnerInput,
    observation: { regenerations: number },
  ): Promise<LocalAgentTurnRunnerResult> {
    const baseToolContext = requireToolContext(input);
    const observedLlm = withLlmResponseIdentifierLogging(input.llm, {
      sessionId: input.sessionId,
      turnId: input.turnId,
      logger: this.deps.logger,
    });
    const state = createGatewayRunnerState(input);
    const toolContext = withTurnEventReporter(baseToolContext, state);
    if (input.signal?.aborted) {
      await appendCancelledTurn(input, state);
      return buildGatewayRunnerResult(input, state);
    }
    const acceptance = inputAcceptance(input);
    if (acceptance === 'immediate') noteInputAccepted(input, state);
    const writer = new GatewayOutputEventWriter(
      state.visibleText.watch(gateTerminalOnAbort(input)),
      { ptcEnabled: input.ptcTools !== undefined || readPtcChildTools(input.tools) !== undefined },
    );
    state.activeWriter = writer;
    // Pi 밖에서 생긴 부수 이벤트(사용자 끼어들기 철회 등)는 같은 writer를 거쳐 Pi의 프레임과 하나의 순서를 공유한다.
    await input.sideEventRouter?.attach(writer);
    const turnAbort = new AbortController();
    const scope = { input, toolContext, observedLlm, state, writer, turnAbort, observation };
    const result = await this.runPi({ ...scope, acceptance });
    if (state.recallFailure) throw state.recallFailure.error;
    // onRejected가 마무리한(writer가 이미 block) 결과만 종료 상태를 넘겨받는다. 아니면 Pi의 종료 상태 프레임은 이미 평소대로 내려갔다.
    await settleGatewayTurn(
      { input, state, writer, ...(this.deps.logger ? { logger: this.deps.logger } : {}) },
      writer.blocked ? result?.contentReview : undefined,
    );
    input.sideEventRouter?.detach(writer);
    reportDeferredInputAcceptance(input, state);
    return buildGatewayRunnerResult(input, state);
  }

  private async runPi(scope: GatewayTurnScope): Promise<RunTurnResult | void> {
    const { input, toolContext, observedLlm, state, writer, turnAbort } = scope;
    const displayWriter = sendToUserDisplayWriter(input, writer);
    const contextUsageAttempt = this.deps.prepareContextUsageAttempt(
      input,
      observedLlm,
      displayWriter,
    );
    const ptcTools = input.ptcTools ?? readPtcChildTools(input.tools);
    const direct = directPtcChildCallWiring(input, ptcTools, toolContext, this.deps.metricsClient);
    const deferred = ptcTools ? undefined : deferredToolDirectCallWiring(input.tools);
    const resolveMissingTool = chainedResolveMissingTool(
      direct.toolConfig.resolveMissingTool,
      deferred?.resolveMissingTool,
    );
    const hooks = turnHooks(scope, direct.input.hooks);
    const contentReview = this.contentReviewOptions(scope);
    let result: RunTurnResult | void;
    const signal = combineAbortSignals(input.signal, turnAbort.signal);
    try {
      result = await this.deps.piRunner.runTurn({
        ...toPiRunTurnInput(input),
        ...observeSteering(input, state),
        ...(hooks ? { hooks } : {}),
        ...(contentReview ? { contentReview } : {}),
        ...turnTimingField(input),
        ...state.visibleText.runInput(),
        llm: contextUsageAttempt?.llm ?? observedLlm,
        eventWriter: contextUsageAttempt?.eventWriter ?? displayWriter,
        signal: signal.signal,
        captureToolTiming: getRuntimeBuildEnv() !== 'prod',
        eventIdGenerator: state.eventIdGenerator,
        runtimeSeqGenerator: state.runtimeSeqGenerator,
        toolConfig: {
          tools: input.tools ?? [],
          ...direct.toolConfig,
          ...deferred,
          resolveMissingTool,
          missingToolMessage: (toolName) => missingTurnToolMessage(toolName, ptcTools),
          disableBuiltinToolFallback: input.disableBuiltinToolFallback ?? true,
          context: toolContext,
        },
      });
    } catch (runFailure) {
      throw await attemptFailureAfterDrain(writer, runFailure);
    } finally {
      signal.release();
    }
    await writer.drain();
    return result;
  }

  /** 호스팅 모델 turn에만 반려 처리를 켠다. BYOK는 provider에 직접 연결하며 심사를 거치지 않는다. */
  private contentReviewOptions(scope: GatewayTurnScope): ContentReviewTurnOptions | undefined {
    const { input } = scope;
    if (input.contentReviewRequired === false) return undefined;
    const defaultGuidePrompt =
      input.outputRevisionInstruction ?? DEFAULT_OUTPUT_REVISION_INSTRUCTION;
    const reviewResponse = this.deps.reviewOutput
      ? createGatewayOutputReview({
          review: this.deps.reviewOutput,
          defaultGuidePrompt,
          sessionId: input.sessionId,
          turnId: input.turnId,
          ...(this.deps.contentSafety ? { contentSafety: this.deps.contentSafety } : {}),
          ...(this.deps.logger ? { logger: this.deps.logger } : {}),
          ...(this.deps.metricsClient ? { metricsClient: this.deps.metricsClient } : {}),
        })
      : undefined;
    return {
      maxRegenerations: this.deps.maxRegenerations,
      defaultGuidePrompt,
      onRejected: (rejection) => onContentRejected({ ...scope, rejection }),
      ...(reviewResponse ? { reviewResponse } : {}),
    };
  }
}

type InputAcceptance = 'immediate' | 'first-reply' | undefined;

/** TUI는 입력 수락 알림을 이번 턴 답변이 끝난 뒤로 미뤄 보낸다. */
function reportDeferredInputAcceptance(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
): void {
  if (input.deferInputReviewResolution !== true || !state.inputAccepted) return;
  if (!input.signal?.aborted) input.onInputReviewResolved?.(false);
}

/** 이번 턴에 Pi에 넘기는 hooks: 호스팅 모델이 첫 정상 답변을 기다려야 사용자 원문을 수락한 것으로 볼 때, 맨 앞에 관찰을 추가한다. */
function turnHooks(
  scope: Pick<GatewayTurnScope, 'input' | 'state' | 'acceptance'>,
  directHooks: PiRunTurnInput['hooks'],
): PiRunTurnInput['hooks'] {
  const { input, state } = scope;
  return withInputAcceptanceHook(
    directHooks ?? input.hooks,
    scope.acceptance === 'first-reply' ? () => noteInputAccepted(input, state) : undefined,
  );
}

/**
 * Pi가 실패하면 먼저 대기 중인 이벤트를 다 보낸 뒤 무엇을 던질지 정한다: 전달도 실패했고 같은 오류가 아니면 함께 던진다.
 * 이벤트 전달 실패 자체가 Pi를 실패시키므로 이때 둘은 같은 오류이며 중복해서 감싸지 않는다.
 */
async function attemptFailureAfterDrain(
  writer: GatewayOutputEventWriter,
  runFailure: unknown,
): Promise<unknown> {
  try {
    await writer.drain();
  } catch (deliveryFailure) {
    if (deliveryFailure === runFailure) return runFailure;
    return new AggregateError(
      [runFailure, deliveryFailure],
      'Pi attempt and event delivery failed.',
    );
  }
  return runFailure;
}

function hasMatchingInputDecision(input: LocalRuntimeTurnRunnerInput): boolean {
  return Boolean(
    input.inputSafetyDigest &&
    isInputSafetyDecisionFor(input.inputSafetyDecision, input.inputSafetyDigest),
  );
}

/**
 * 이번 턴의 사용자 원문이 언제 수락된 것으로 치는지(세션 제목을 이것으로 생성):
 * - `immediate`: BYOK로 게이트웨이 심사를 거치지 않거나, 이번 턴 입력과 완전히 같은 과거 허용 기록이 있다.
 * - `first-reply`: 호스팅 모델은 이번 턴 첫 모델 호출의 답변이 정상 종료되기를 기다려야 하며, 게이트웨이의 입력 심사는 이 호출과 함께 끝난다.
 *   이 호출이 반려되어 이번 턴이 끝나면(철회, 고정 답변, 재전송 소진) 수락으로 치지 않는다.
 * - `undefined`: 보이는 입력이 없거나 관심 있는 쪽이 없다.
 */
function inputAcceptance(input: LocalRuntimeTurnRunnerInput): InputAcceptance {
  if (!input.onInputReviewResolved) return undefined;
  if (input.contentReviewRequired === false || hasMatchingInputDecision(input)) return 'immediate';
  return input.reviewUserInput?.trim() ? 'first-reply' : undefined;
}

function noteInputAccepted(input: LocalRuntimeTurnRunnerInput, state: GatewayRunnerState): void {
  if (state.inputAccepted) return;
  state.inputAccepted = true;
  if (input.deferInputReviewResolution !== true) input.onInputReviewResolved?.(false);
}

/**
 * afterLlmCall hook의 맨 앞에서 답변을 관찰한다: 이번 턴에서 처음 정상 종료된 답변(error / aborted 아님)이 도착하면
 * 한 번 알린다. 게이트웨이가 반려한 답변은 afterLlmCall hook까지 오지 않는다. 관찰 자체는 예외를 던지면 안 되며, 던지면 Pi가 이번 턴을 실패시킨다.
 */
function withInputAcceptanceHook(
  hooks: PiRunTurnInput['hooks'],
  onAccepted: (() => void) | undefined,
): PiRunTurnInput['hooks'] {
  if (!onAccepted) return hooks;
  let accepted = false;
  const observe: PiAfterLlmCallHook = ({ message }) => {
    if (accepted || message.stopReason === 'error' || message.stopReason === 'aborted') {
      return undefined;
    }
    accepted = true;
    try {
      onAccepted();
    } catch {
      // 제목은 부수 작업이므로 이번 턴 결과를 바꾸면 안 된다.
    }
    return undefined;
  };
  return { ...hooks, afterLlmCallHook: [observe, ...(hooks?.afterLlmCallHook ?? [])] };
}

/**
 * 이번 턴에 끼어든 메시지가 있었는지 기록한다: Pi가 폴링할 때마다 받은 메시지는 다음 모델 호출과 함께 이번 턴에 들어간다.
 * 출력이 차단되면 이에 따라 턴 전체를 철회할 수 있는지 판단한다(`gateway-settlement.ts` 참고).
 */
function observeSteering(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
): Pick<PiRunTurnInput, 'getSteeringMessages'> {
  const poll = input.getSteeringMessages;
  if (!poll) return {};
  return {
    getSteeringMessages: async (context) => {
      const messages = await poll(context);
      if (messages.length > 0) state.steeringJoined = true;
      return messages;
    },
  };
}

/** 접수 때 찍은 준비 단계 시점은 시간을 재는 턴에만 넘겨 첫 글자 계측에 쓴다. */
function turnTimingField(input: LocalRuntimeTurnRunnerInput): Pick<PiRunTurnInput, 'turnTiming'> {
  return input.turnTiming ? { turnTiming: input.turnTiming } : {};
}

/** Bunny의 send_to_user는 표시 쪽에서 일반 본문으로 바꿔 쓴다. writer 자체는 심사에 보내지 않고 내려보내기만 한다. */
function sendToUserDisplayWriter(
  input: LocalRuntimeTurnRunnerInput,
  writer: PiEventWriter,
): PiEventWriter {
  return hasSendToUserTool(input.tools)
    ? new SendToUserDisplayProjectionWriter(writer, input.replyOrigin)
    : writer;
}

/**
 * 사용자가 중단하면 Pi의 종료 상태 프레임을 눌러 둔다: Pi는 중단 시 마지막 assistant 완료 프레임을 보내지 않으며, runner가 먼저 표시된 부분을
 * 원래 메시지 id로 DB에 저장한 뒤 중단 종료 상태를 쓴다(`appendCancelledTurn` 참고).
 */
function gateTerminalOnAbort(input: LocalRuntimeTurnRunnerInput): PiEventWriter {
  const suppressTerminal = (): boolean => input.signal?.aborted === true;
  return {
    pushRuntime: async (event) => {
      if (isTerminalStatus(event) && suppressTerminal()) return;
      await input.eventWriter.pushRuntime(event);
    },
    appendEvents: async (events) => {
      const accepted =
        events.some(isTerminalStatus) && suppressTerminal()
          ? events.filter((event) => !isTerminalStatus(event))
          : events;
      if (accepted.length > 0) await input.eventWriter.appendEvents(accepted);
    },
  };
}
