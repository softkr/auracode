import type { AgentMessage, StreamFn } from '@earendil-works/pi-agent-core';
import type { Api, Model, Tool } from '@earendil-works/pi-ai';

export type MemoryModelKind = 'capture' | 'consolidation' | 'migration';

interface MemoryToolLoopRequestBase {
  readonly kind: MemoryModelKind;
  readonly modelName: string;
  readonly reasoningEffort: 'low' | 'medium' | 'high';
  readonly systemPrompt: string;
  readonly briefing: string;
  readonly tools: readonly MemoryLoopTool[];
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
}

/** 기존 턴 루프: 온전한 턴 단위로 예산을 계산하며, 길이 때문에 잘린 응답도 한 턴을 차지한다. */
export interface MemoryTurnLoopRequest extends MemoryToolLoopRequestBase {
  readonly executionMode?: undefined;
  readonly maxTurns: number;
}

/** 정리용 독립 Agent와 컨텍스트 압축: 물리 모델 요청 단위로 예산을 계산하며, 압축 요청과 상류 재시도도 포함한다. */
export interface MemoryConsolidationAgentRequest extends MemoryToolLoopRequestBase {
  readonly executionMode: 'consolidation-agent';
  readonly maxRequests: number;
}

/** runToolLoop의 요청 형태. 도구 실행기는 ModelGateway가 경계를 바인딩해 전달한다. 두 루프는 예산 단위가 달라 필드 이름도 다르다. */
export type MemoryToolLoopRequest = MemoryTurnLoopRequest | MemoryConsolidationAgentRequest;

interface MemoryLoopTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: Tool['parameters'];
  execute(args: Record<string, unknown>): Promise<{
    readonly text: string;
    readonly isError?: boolean;
  }>;
}

export type MemoryToolLoopResult = { readonly status: 'completed' | 'agent-limit-exceeded' };

/** 정리 Agent는 필요한 능력만 선언하고, 조립 계층이 Runtime의 기존 압축 구현을 주입한다. reminder는 압축 후에 보충하는 이어 작업 메시지다. */
export type MemoryContextCompactorFactory = (
  reminder: () => AgentMessage,
) => (input: {
  readonly messages: readonly AgentMessage[];
  readonly model: Model<Api>;
  readonly streamFn: StreamFn;
  readonly systemPrompt: string;
  readonly tools: readonly Tool[];
  readonly thinkingLevel: 'low' | 'medium' | 'high';
  readonly maxTokens: number;
  readonly signal: AbortSignal;
}) => Promise<readonly AgentMessage[] | undefined>;
