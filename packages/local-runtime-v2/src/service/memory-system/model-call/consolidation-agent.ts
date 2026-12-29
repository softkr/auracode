import { Agent, type StreamFn } from '@earendil-works/pi-agent-core';
import {
  createAssistantMessageEventStream,
  type AssistantMessage,
  type AssistantMessageEvent,
} from '@earendil-works/pi-ai';
import { convertToLlm } from '@earendil-works/pi-coding-agent/messages';
import type { LocalModelResolverLike } from '../../model-system/index.js';
import type {
  MemoryConsolidationAgentRequest,
  MemoryContextCompactorFactory,
  MemoryToolLoopResult,
} from './contracts.js';
import { callMemoryModel, type MemoryModelCallObserver } from './observed-call.js';
import { TRUNCATED_TOOL_CALL_MESSAGE, TRUNCATED_TURN_MESSAGE } from './tool-loop.js';

type Resolution = Awaited<ReturnType<LocalModelResolverLike['resolveModel']>>;

/** 압축 후에 보충하는 이어 작업 설명: 체크포인트는 없으며, 작업 디렉터리의 두 초안이 곧 완료한 진행 상황이다. */
const RESUME_AFTER_COMPACTION =
  'The MEMORY.md and memory_summary.md drafts in the working directory are the progress made so far. Continue editing them.';

class ConsolidationBudgetExceeded extends Error {
  constructor() {
    super('agent-limit-exceeded');
  }
}

/**
 * 정리용 독립 Pi Agent(§5.6): 정리 도구만 조립하고, 컨텍스트가 창에 가까워지면 Runtime의 압축 알고리즘으로 압축한 뒤
 * 같은 작업 디렉터리를 계속 편집한다. 모델 응답이 더는 도구를 호출하지 않으면 끝나며, 편집 효과는 작업 디렉터리 내용이 기준이다.
 * 물리 요청 수(압축 요청과 상류 재시도 포함)가 maxRequests에 이르면 agent-limit-exceeded를 반환한다.
 * 모델 오류는 예외로 던져 ModelGateway가 일괄 분류한다.
 */
export async function runConsolidationAgent(input: {
  readonly request: MemoryConsolidationAgentRequest;
  readonly createContextCompactor: MemoryContextCompactorFactory;
  /** 요청마다 모델과 자격 증명을 다시 해석해, 장시간 실행 중 교체된 token을 가져올 수 있다. */
  readonly resolve: () => Promise<{ readonly resolved: Resolution; readonly stream: StreamFn }>;
  readonly nowMs: () => number;
  readonly modelCalls?: MemoryModelCallObserver;
  readonly diagnosticEvent?: (event: string, payload: unknown) => void;
}): Promise<MemoryToolLoopResult> {
  const { request, nowMs } = input;
  const initial = await input.resolve();
  let requests = 0;
  let budgetExceeded = false;
  let failure: unknown;
  let hasNextTurn = false;
  // 예산은 물리 요청 단위다. 실제 요청을 보내기 전마다 등록하고 상한을 넘으면 전송을 거부한다.
  const observer: MemoryModelCallObserver = {
    started: (call) => {
      if (requests >= request.maxRequests) {
        budgetExceeded = true;
        throw new ConsolidationBudgetExceeded();
      }
      requests++;
      return input.modelCalls?.started(call) ?? String(requests);
    },
    finished: (id, result) => input.modelCalls?.finished(id, result),
  };
  const stream: StreamFn = async (_model, context, options) => {
    request.signal.throwIfAborted();
    const { resolved, stream: upstream } = await input.resolve();
    const output = createAssistantMessageEventStream();
    let terminal: Extract<AssistantMessageEvent, { type: 'done' | 'error' }> | undefined;
    try {
      input.diagnosticEvent?.('llm.request', {
        kind: request.kind,
        model: request.modelName,
        systemPrompt: context.systemPrompt,
        messages: context.messages,
        tools: context.tools,
      });
      const response = await callMemoryModel({
        resolved,
        stream: upstream,
        context,
        options,
        modelCalls: observer,
        reasoningEffort: request.reasoningEffort,
        maxTokens: options?.maxTokens ?? request.maxOutputTokens,
        signal: request.signal,
        nowMs,
        consume: async (source) => {
          for await (const event of source) {
            if (event.type === 'done' || event.type === 'error') terminal = event;
            else output.push(event);
          }
          return source.result();
        },
      });
      failure = undefined;
      input.diagnosticEvent?.('llm.response', { kind: request.kind, response });
      input.diagnosticEvent?.('llm.usage', { usage: response.usage });
      if (terminal) output.push(terminal);
      output.end(response);
    } catch (error) {
      failure = error;
      const response = failedResponse(resolved, error, nowMs());
      output.push({ type: 'error', reason: 'error', error: response });
      output.end(response);
    }
    return output;
  };
  const compact = input.createContextCompactor(() => ({
    role: 'user',
    timestamp: nowMs(),
    content: `${request.briefing}\n\n${RESUME_AFTER_COMPACTION}`,
  }));
  const agent: Agent = new Agent({
    initialState: {
      systemPrompt: request.systemPrompt,
      model: initial.resolved.model,
      thinkingLevel: request.reasoningEffort,
      tools: request.tools.map((tool) => ({
        name: tool.name,
        label: tool.name,
        description: tool.description,
        parameters: tool.parameters,
        executionMode: 'sequential' as const,
        execute: async (_id, args) => {
          request.signal.throwIfAborted();
          input.diagnosticEvent?.('tool.request', { name: tool.name, arguments: args });
          const result = await tool.execute(args as Record<string, unknown>);
          input.diagnosticEvent?.('tool.response', { name: tool.name, result });
          return {
            content: [{ type: 'text' as const, text: result.text }],
            details: {},
            isError: result.isError,
          };
        },
      })),
    },
    convertToLlm,
    streamFn: stream,
    toolExecution: 'sequential',
    // 출력이 길이 상한에 걸리면 도구 호출 인자가 이미 잘렸으므로, 실행하면 불완전한 내용만 쓰게 된다.
    beforeToolCall: async ({ assistantMessage }) =>
      assistantMessage.stopReason === 'length'
        ? { block: true, reason: TRUNCATED_TOOL_CALL_MESSAGE }
        : undefined,
    shouldStopAfterTurn: () => budgetExceeded,
    // 다음 턴이 남아 있을 때만 압축하며, 최종 응답 뒤에는 요청을 더 쓰지 않는다.
    prepareNextTurn: async () => {
      if (budgetExceeded || !hasNextTurn) return undefined;
      const result = await compact({
        messages: agent.state.messages,
        model: initial.resolved.model,
        streamFn: stream,
        systemPrompt: request.systemPrompt,
        tools: [...request.tools],
        thinkingLevel: request.reasoningEffort,
        maxTokens: request.maxOutputTokens,
        signal: request.signal,
      });
      if (!result) return undefined;
      input.diagnosticEvent?.('context.compacted', {
        before: agent.state.messages.length,
        after: result.length,
      });
      const replacement = [...result];
      agent.state.messages = replacement;
      return {
        context: {
          systemPrompt: request.systemPrompt,
          messages: replacement,
          tools: agent.state.tools,
        },
      };
    },
  });
  const abort = () => agent.abort();
  agent.subscribe((event) => {
    if (event.type !== 'turn_end') return;
    const truncated = event.message.role === 'assistant' && event.message.stopReason === 'length';
    hasNextTurn = event.toolResults.length > 0 || truncated;
    // 도구 호출이 하나도 없는 채로 응답이 잘렸으면 아직 다 쓰지 못한 것뿐이므로, 안내를 되채워 계속하게 하고 완료로 보지 않는다.
    if (
      truncated &&
      event.message.role === 'assistant' &&
      !event.message.content.some((part) => part.type === 'toolCall')
    ) {
      agent.followUp({ role: 'user', timestamp: nowMs(), content: TRUNCATED_TURN_MESSAGE });
    }
  });
  request.signal.addEventListener('abort', abort, { once: true });
  try {
    await agent.prompt(request.briefing);
    if (budgetExceeded) return { status: 'agent-limit-exceeded' };
    if (agent.state.errorMessage) throw failure ?? new Error(agent.state.errorMessage);
    request.signal.throwIfAborted();
    return { status: 'completed' };
  } catch (error) {
    if (budgetExceeded) return { status: 'agent-limit-exceeded' };
    throw error;
  } finally {
    request.signal.removeEventListener('abort', abort);
  }
}

function failedResponse(resolved: Resolution, error: unknown, timestamp: number): AssistantMessage {
  return {
    role: 'assistant',
    content: [],
    api: resolved.model.api,
    provider: resolved.model.provider,
    model: resolved.model.id,
    stopReason: 'error',
    errorMessage: error instanceof Error ? error.message : String(error),
    timestamp,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
  };
}
