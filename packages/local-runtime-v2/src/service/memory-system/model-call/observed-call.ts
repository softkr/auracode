import type { StreamFn } from '@earendil-works/pi-agent-core';
import type { AssistantMessage } from '@earendil-works/pi-ai';
import {
  LLM_RETRY_BEFORE_REQUEST,
  LLM_RETRY_REQUEST_SETTLED_OBSERVER,
  type LLMRequestSettledEvent,
} from '@mavis/agent-core/pi-turn-runner';
import type { LocalModelResolverLike } from '../../model-system/index.js';
import type { MemoryToolLoopRequest } from './contracts.js';

/** 메타데이터 관찰 인터페이스. 기억 모듈이 작업 연관과 영속화를 소유하고, 모델 계층은 실제 요청만 보고한다. */
export interface MemoryModelCallObserver {
  started(input: {
    readonly model: string;
    readonly reasoningEffort: string;
    readonly startedAtMs: number;
  }): string;
  finished(
    callId: string,
    result: {
      readonly finishedAtMs: number;
      readonly stopReason: string;
      readonly usage?: {
        readonly input?: number;
        readonly output?: number;
        readonly cacheRead?: number;
        readonly cacheWrite?: number;
        readonly totalTokens?: number;
      };
    },
  ): void;
}

/**
 * physical attempt마다 따로 장부를 만든다. 쓰기 실패는 이후 요청을 막으며 best-effort observer가 삼키지 않는다.
 * 기억 모델 호출은 모두 withLLMRetry를 통해 보내고 요청 전 콜백과 정산 콜백에서 장부를 남기므로, 재시도 요청도 각각 한 건씩 기록된다.
 */
async function observeMemoryModelCall(
  input: {
    readonly modelCalls?: MemoryModelCallObserver;
    readonly model: string;
    readonly reasoningEffort: string;
    readonly nowMs: () => number;
    readonly signal: AbortSignal;
  },
  invoke: (options?: {
    readonly [LLM_RETRY_BEFORE_REQUEST]?: (requestAttempt: number) => void;
    readonly [LLM_RETRY_REQUEST_SETTLED_OBSERVER]?: (event: LLMRequestSettledEvent) => void;
  }) => Promise<AssistantMessage>,
): Promise<AssistantMessage> {
  const observer = input.modelCalls;
  if (!observer) return invoke();
  let active: { callId: string; requestAttempt: number; settled: boolean } | undefined;
  let writeFailure: { error: unknown } | undefined;
  const assertWritable = (): void => {
    if (writeFailure) throw writeFailure.error;
  };
  const start = (requestAttempt: number): void => {
    assertWritable();
    active = {
      callId: observer.started({
        model: input.model,
        reasoningEffort: input.reasoningEffort,
        startedAtMs: input.nowMs(),
      }),
      requestAttempt,
      settled: false,
    };
  };
  const finish = (result: Parameters<MemoryModelCallObserver['finished']>[1]): void => {
    if (!active || active.settled) return;
    active.settled = true;
    try {
      observer.finished(active.callId, result);
    } catch (error) {
      writeFailure = { error };
      throw error;
    }
  };
  let result: AssistantMessage;
  try {
    result = await invoke({
      [LLM_RETRY_BEFORE_REQUEST]: start,
      [LLM_RETRY_REQUEST_SETTLED_OBSERVER]: (event) => {
        if (event.requestAttempt !== active?.requestAttempt) return;
        finish({
          finishedAtMs: input.nowMs(),
          stopReason: { success: 'stop', abort: 'aborted', error: 'error' }[event.outcome],
          ...(event.reportedUsage ? { usage: event.reportedUsage } : {}),
        });
      },
    });
  } catch (error) {
    assertWritable();
    finish({
      finishedAtMs: input.nowMs(),
      stopReason: input.signal.aborted ? 'aborted' : 'error',
    });
    throw error;
  }
  assertWritable();
  finish({
    finishedAtMs: input.nowMs(),
    stopReason: result.stopReason,
    usage: result.usage,
  });
  return result;
}

/** 단발, 턴 루프, 정리 Agent가 요청 매개변수와 물리 시도 장부를 함께 쓴다. 루프와 종료 상태 해석은 여전히 호출자가 맡는다. */
export async function callMemoryModel(input: {
  readonly resolved: Awaited<ReturnType<LocalModelResolverLike['resolveModel']>>;
  readonly stream: StreamFn;
  readonly context: Parameters<StreamFn>[1];
  readonly options?: Parameters<StreamFn>[2];
  readonly reasoningEffort: MemoryToolLoopRequest['reasoningEffort'];
  readonly maxTokens: number;
  readonly signal: AbortSignal;
  readonly nowMs: () => number;
  readonly modelCalls?: MemoryModelCallObserver;
  /** 스트리밍 이벤트를 전달해야 하면 호출자가 이벤트 스트림을 소비하고 최종 메시지를 반환한다. */
  readonly consume?: (stream: Awaited<ReturnType<StreamFn>>) => Promise<AssistantMessage>;
}): Promise<AssistantMessage> {
  const { resolved } = input;
  return observeMemoryModelCall(
    {
      modelCalls: input.modelCalls,
      model: `${resolved.model.provider}/${resolved.model.id}`,
      reasoningEffort: input.reasoningEffort,
      nowMs: input.nowMs,
      signal: input.signal,
    },
    async (retryOptions) => {
      const stream = await input.stream(resolved.model, input.context, {
        ...input.options,
        ...(resolved.apiKey ? { apiKey: resolved.apiKey } : {}),
        ...(resolved.headers ? { headers: resolved.headers } : {}),
        ...(resolved.fetch ? { fetch: resolved.fetch } : {}),
        ...(retryOptions ?? {}),
        // 추론 강도는 기억 설정(설계 §2.3)에서 오며 세션 쪽 thinkingLevel을 덮어쓴다.
        reasoning: input.reasoningEffort,
        maxTokens: input.maxTokens,
        signal: input.signal,
      });
      return input.consume ? input.consume(stream) : stream.result();
    },
  );
}
