import type { Message, Tool } from '@earendil-works/pi-ai';
import type { LocalModelResolverLike } from '../../model-system/index.js';
import type {
  MemoryToolLoopRequest,
  MemoryToolLoopResult,
  MemoryTurnLoopRequest,
} from './contracts.js';
import { callMemoryModel, type MemoryModelCallObserver } from './observed-call.js';

type MemoryLoopTool = MemoryToolLoopRequest['tools'][number];
type Resolution = Awaited<ReturnType<LocalModelResolverLike['resolveModel']>>;

/**
 * Memory V2 Stage Two의 다중 턴 도구 루프(§5.6): 모델이 호출자가 준 도구 경계
 * 안에서 스스로 편집하게 하고, 모델이 더는 도구를 호출하지 않거나(완료) 턴 상한에 닿을 때까지 진행한다. 모델 오류는
 * 예외로 던져 ModelGateway가 일괄 분류하며, 편집 효과는 작업 디렉터리 내용이 기준이다.
 */
export async function runMemoryToolLoop(input: {
  readonly request: MemoryTurnLoopRequest;
  /** 단계마다 모델과 자격 증명을 다시 해석한다. */
  readonly resolve: () => Promise<{
    readonly resolved: Resolution;
    readonly stream: NonNullable<Resolution['streamFn']>;
  }>;
  readonly nowMs: () => number;
  readonly diagnosticEvent?: (event: string, payload: unknown) => void;
  readonly modelCalls?: MemoryModelCallObserver;
}): Promise<MemoryToolLoopResult> {
  const { request } = input;
  const tools: Tool[] = request.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));
  const messages: Message[] = [
    { role: 'user', content: request.briefing, timestamp: input.nowMs() },
  ];

  for (let turn = 0; turn < request.maxTurns; turn += 1) {
    // 회차 전체가 수십 분 이어질 수 있고 그동안 로그인 자격 증명이 교체된다. 단계마다 다시 해석해, 만료된 token을 계속 써서 401을 받지 않게 한다.
    const { resolved, stream } = await input.resolve();
    const startedAtMs = input.nowMs();
    input.diagnosticEvent?.('llm.request', {
      kind: request.kind,
      turn: turn + 1,
      model: request.modelName,
      reasoningEffort: request.reasoningEffort,
      systemPrompt: request.systemPrompt,
      messages,
      tools,
      maxOutputTokens: request.maxOutputTokens,
    });
    const result = await runMemoryLoopStep({
      stream,
      resolved,
      request,
      messages,
      tools,
      diagnosticEvent: input.diagnosticEvent,
      modelCalls: input.modelCalls,
      nowMs: input.nowMs,
    });
    input.diagnosticEvent?.('llm.usage', {
      turn: turn + 1,
      usage: result.usage,
      durationMs: input.nowMs() - startedAtMs,
    });
    messages.push(result);

    const toolCalls = result.content.filter((part) => part.type === 'toolCall');
    if (toolCalls.length === 0) {
      // 완료 프로토콜: 모델이 스스로 도구 호출을 멈춰야 완료이며 최종 텍스트는 결과에 참여하지 않는다. 출력 상한에 걸린 응답은
      // 다 쓰지 못한 것뿐이다. 안내를 되채운 뒤 다음 단계를 계속하면 앞 단계에서 끝낸 편집이 무효가 되지 않고, 헛돈 것을
      // 완료로 여겨 바뀌지 않은 산출물을 발행하지도 않는다. 턴 상한을 다 써야 agent-limit-exceeded로 실패한다.
      if (result.stopReason !== 'length') return { status: 'completed' };
      messages.push(truncationNudge(input.nowMs));
      continue;
    }
    messages.push(
      // 출력이 길이 상한에 걸리면 도구 호출 인자가 이미 잘렸으므로, 실행하면 불완전한 내용만 쓰게 된다.
      ...(result.stopReason === 'length'
        ? rejectTruncatedToolCalls(toolCalls, input.nowMs)
        : await executeMemoryLoopToolCalls(
            request.tools,
            toolCalls,
            input.nowMs,
            input.diagnosticEvent,
          )),
    );
  }
  return { status: 'agent-limit-exceeded' };
}

/** 단일 단계 모델 호출: 종료 상태가 error/aborted면 던져서 ModelGateway가 일괄 분류하게 한다. */
async function runMemoryLoopStep(step: {
  readonly stream: NonNullable<
    Awaited<ReturnType<LocalModelResolverLike['resolveModel']>>['streamFn']
  >;
  readonly resolved: Awaited<ReturnType<LocalModelResolverLike['resolveModel']>>;
  readonly request: MemoryTurnLoopRequest;
  readonly messages: readonly Message[];
  readonly tools: readonly Tool[];
  readonly diagnosticEvent?: (event: string, payload: unknown) => void;
  readonly modelCalls?: MemoryModelCallObserver;
  readonly nowMs: () => number;
}) {
  const { stream, resolved, request } = step;
  const result = await callMemoryModel({
    resolved,
    stream,
    context: {
      systemPrompt: request.systemPrompt,
      messages: [...step.messages],
      tools: [...step.tools],
    },
    modelCalls: step.modelCalls,
    reasoningEffort: request.reasoningEffort,
    maxTokens: request.maxOutputTokens,
    nowMs: step.nowMs,
    signal: request.signal,
  });
  step.diagnosticEvent?.('llm.response', { kind: request.kind, response: result });
  if (result.stopReason === 'error' || result.stopReason === 'aborted') {
    throw new Error(result.errorMessage ?? `Memory model ${result.stopReason}`);
  }
  return result;
}

export const TRUNCATED_TOOL_CALL_MESSAGE =
  'The response reached the output token limit, so this tool call was cut off and not executed. ' +
  'Retry with smaller calls: split large content across several calls.';

export const TRUNCATED_TURN_MESSAGE =
  'The previous reply reached the output token limit before any tool call, so nothing was applied. ' +
  'Continue directly with tool calls and split large content across several calls.';

/** 단계 전체에 도구 호출이 하나도 없이 잘렸을 때 되채우는 안내. 모델은 이를 보고 다음 단계에서 편집을 계속한다. */
function truncationNudge(nowMs: () => number): Message {
  return {
    role: 'user',
    content: TRUNCATED_TURN_MESSAGE,
    timestamp: nowMs(),
  };
}

/** 응답이 길이 때문에 잘리면 어떤 호출도 실행하지 않고, 재시도 가능한 오류를 일괄로 되채워 모델이 출력을 나누도록 유도한다. */
function rejectTruncatedToolCalls(
  toolCalls: readonly { readonly id: string; readonly name: string }[],
  nowMs: () => number,
): Message[] {
  return toolCalls.map((call) => ({
    role: 'toolResult',
    toolCallId: call.id,
    toolName: call.name,
    content: [{ type: 'text', text: TRUNCATED_TOOL_CALL_MESSAGE }],
    isError: true,
    timestamp: nowMs(),
  }));
}

/** 도구 호출을 하나씩 실행해 toolResult 메시지를 만든다. 알 수 없는 도구와 실행 예외는 모두 오류 결과로 되채운다. */
async function executeMemoryLoopToolCalls(
  tools: readonly MemoryLoopTool[],
  toolCalls: readonly {
    readonly id: string;
    readonly name: string;
    readonly arguments?: Record<string, unknown>;
  }[],
  nowMs: () => number,
  diagnosticEvent?: (event: string, payload: unknown) => void,
): Promise<Message[]> {
  const results: Message[] = [];
  for (const call of toolCalls) {
    const startedAtMs = nowMs();
    diagnosticEvent?.('tool.request', {
      toolCallId: call.id,
      name: call.name,
      arguments: call.arguments,
    });
    const tool = tools.find((candidate) => candidate.name === call.name);
    let outcome: { readonly text: string; readonly isError?: boolean };
    if (tool) {
      try {
        outcome = await tool.execute(call.arguments ?? {});
      } catch (error: unknown) {
        outcome = {
          text: error instanceof Error ? error.message : 'Tool failed.',
          isError: true,
        };
      }
    } else {
      outcome = { text: `Unknown tool: ${call.name}`, isError: true };
    }
    diagnosticEvent?.('tool.response', {
      toolCallId: call.id,
      name: call.name,
      result: outcome,
      durationMs: nowMs() - startedAtMs,
    });
    results.push({
      role: 'toolResult',
      toolCallId: call.id,
      toolName: call.name,
      content: [{ type: 'text', text: outcome.text }],
      isError: outcome.isError === true,
      timestamp: nowMs(),
    });
  }
  return results;
}
