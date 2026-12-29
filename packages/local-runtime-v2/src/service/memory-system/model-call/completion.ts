import { randomUUID } from 'node:crypto';
import {
  withLLMRetry,
  withOutboundSecretMask,
  type LLMRetryOptions,
} from '@mavis/agent-core/pi-turn-runner';
import type { Tool } from '@earendil-works/pi-ai';
import { ThinkingLevel, type IAgentConfig } from '@mavis/protocol';
import type { LocalModelResolverLike } from '../../model-system/index.js';
import { parseMemoryModelOverride } from './model-override.js';
import type {
  MemoryContextCompactorFactory,
  MemoryModelKind,
  MemoryToolLoopRequest,
  MemoryToolLoopResult,
} from './contracts.js';
import { readMemorySubmission } from './submission.js';
import { callMemoryModel, type MemoryModelCallObserver } from './observed-call.js';
import { runConsolidationAgent } from './consolidation-agent.js';
import { runMemoryToolLoop } from './tool-loop.js';

/**
 * Synthetic anchor for the runtime-wide memory model resolution. It is never a
 * real Session id: the resolver uses it only for logging and one attribution
 * header, and writes no Session state.
 */
const GLOBAL_MEMORY_MODEL_ANCHOR = 'memory-v2:global-model-anchor';

/**
 * Session-independent auxiliary model call for Memory V2 (§5.4).
 *
 * Memory V2 resolves one model for the whole runtime instead of following each
 * Agent's own model config. `ModelGateway.resolveContract(kind)` carries no
 * Session, and its `contractId` is hashed into every session state row's
 * `capture_contract_id`; a per-Agent model would make that id vary by Agent and
 * keep re-extracting every session captured under a different one.
 *
 * The resolver only reads `agentConfig.model` plus the Agent header id, and it
 * writes no Session state — `sessionId` reaches logging and one attribution
 * header. A synthetic anchor is therefore safe and keeps resolution
 * deterministic, which is what `contractId` stability requires.
 */
export function createGlobalMemoryModelCompletion(input: {
  /** 정리 Agent의 컨텍스트 압축. 턴 루프만 돌리는 호출자(Bunny 등)는 제공하지 않아도 된다. */
  readonly createContextCompactor?: MemoryContextCompactorFactory;
  readonly preparation: Pick<LocalModelResolverLike, 'resolveModel'>;
  readonly defaultModelName: () => string | undefined;
  readonly nowMs: () => number;
  readonly diagnosticEvent?: (event: string, payload: unknown) => void;
  readonly modelCalls?: MemoryModelCallObserver;
  /** @internal 테스트 이음새: 재시도 백오프의 대기를 교체해 테스트가 실제로 기다리지 않게 한다. */
  readonly retrySleep?: LLMRetryOptions['sleep'];
}) {
  const resolve = async (
    reasoningEffort: 'low' | 'medium' | 'high',
    modelNameOverride?: string,
    toolLoop = false,
  ) => {
    const modelName = modelNameOverride ?? input.defaultModelName();
    if (!modelName) throw new Error('No model is configured for memory.');
    const override = parseMemoryModelOverride(modelName);
    const agentConfig: IAgentConfig = {
      system_prompt: '',
      model: {
        provider: override.provider_id,
        model_id: override.model_id,
        thinking_level: {
          low: ThinkingLevel.LOW,
          medium: ThinkingLevel.MEDIUM,
          high: ThinkingLevel.HIGH,
        }[reasoningEffort],
        capabilities: { selected_thinking_effort: reasoningEffort } as NonNullable<
          IAgentConfig['model']
        >['capabilities'],
      },
      tools: [],
      skills: [],
    };
    const turnId = `turn_memory_${randomUUID()}`;
    const resolved = await input.preparation.resolveModel({
      sessionId: GLOBAL_MEMORY_MODEL_ANCHOR,
      turnId,
      agentConfig,
    });
    const base = withOutboundSecretMask(resolved.streamFn);
    // 일반 세션과 마찬가지로 전송 계층 실패(과부하, 5xx, 네트워크, 속도 제한)는 프레임워크 정책에 따라 백오프 후 다시 보낸다. 할당량 소진, 인증 실패 같은
    // 종료성 오류는 재시도하지 않는다. 단일 key BYOK 등 callLifecycle이 없는 모델은 이전에 전혀 재시도하지 않아, 순간적인 실패 한 번으로
    // 수십 분 걸린 정리 회차 전체가 무효가 되었다.
    const stream = withLLMRetry(base, {
      sessionId: GLOBAL_MEMORY_MODEL_ANCHOR,
      turnId,
      scope: 'memory',
      ...(resolved.callLifecycle ? { lifecycle: resolved.callLifecycle } : {}),
      ...(input.retrySleep ? { sleep: input.retrySleep } : {}),
      // 도구 루프와 정리 Agent는 더는 도구를 호출하지 않는 응답으로 끝난다. 이 응답은 본문이 없을 수 있으며, 빈
      // 응답이 아니라 완료 신호다. 빈 응답으로 보고 다시 보내면 전체 컨텍스트를 실은 요청만 헛되이 보낸다. 단일 호출에서 제출 도구를 내지 않으면 여전히 빈 응답으로 보고 다시 보낸다.
      ...(toolLoop ? { replyGuard: { emptyRetries: 0 } } : {}),
    });
    return { resolved, stream };
  };

  return {
    async resolveModel(request: {
      readonly kind: MemoryModelKind;
      readonly modelName?: string;
      readonly reasoningEffort: 'low' | 'medium' | 'high';
    }) {
      const { resolved } = await resolve(request.reasoningEffort, request.modelName);
      // 출력 상한은 모델 자체 상한을 쓴다. 산출물 크기는 maxSessionDocBytes, maxMemoryMarkdownBytes 같은 바이트 상한이
      // 프로그램 쪽에서 제한한다. token 상한을 한 겹 더 씌우면 긴 세션이 문서 전체를 다시 쓸 때 잘린다.
      const maxOutputTokens = resolved.model.maxTokens;
      // 출력 상한은 설정에 따라 컨텍스트 창에 가까울 수 있다. 기록이 쓸 수 없을 만큼 압축되지 않도록 입력 예산에 창의 절반 이상을 남긴다.
      const outputReserve = Math.min(maxOutputTokens, Math.floor(resolved.model.contextWindow / 2));
      return {
        modelName: `${resolved.model.provider}/${resolved.model.id}`,
        parameters: { reasoning: resolved.thinkingLevel ?? 'off' },
        contextWindow: resolved.model.contextWindow,
        maxInputTokens: Math.max(1, resolved.model.contextWindow - outputReserve),
        maxOutputTokens,
      };
    },
    async complete(request: {
      readonly kind: MemoryModelKind;
      readonly modelName: string;
      readonly reasoningEffort: 'low' | 'medium' | 'high';
      readonly systemPrompt: string;
      readonly canonicalPayloadJson: string;
      readonly maxOutputTokens: number;
      readonly signal: AbortSignal;
      readonly outputTool?: Tool;
    }): Promise<unknown> {
      const { resolved, stream } = await resolve(request.reasoningEffort, request.modelName);
      const startedAtMs = input.nowMs();
      input.diagnosticEvent?.('llm.request', {
        kind: request.kind,
        model: request.modelName,
        reasoningEffort: request.reasoningEffort,
        systemPrompt: request.systemPrompt,
        canonicalPayloadJson: request.canonicalPayloadJson,
        maxOutputTokens: request.maxOutputTokens,
        ...(request.outputTool ? { tools: [request.outputTool] } : {}),
      });
      const result = await callMemoryModel({
        resolved,
        stream,
        context: {
          systemPrompt: request.systemPrompt,
          ...(request.outputTool ? { tools: [request.outputTool] } : {}),
          messages: [
            { role: 'user', content: request.canonicalPayloadJson, timestamp: input.nowMs() },
          ],
        },
        modelCalls: input.modelCalls,
        reasoningEffort: request.reasoningEffort,
        maxTokens: request.maxOutputTokens,
        nowMs: input.nowMs,
        signal: request.signal,
      });
      input.diagnosticEvent?.('llm.response', {
        kind: request.kind,
        response: result,
        durationMs: input.nowMs() - startedAtMs,
      });
      if (result.stopReason === 'error' || result.stopReason === 'aborted') {
        throw new Error(result.errorMessage ?? `Memory model ${result.stopReason}`);
      }
      if (request.outputTool) {
        return readMemorySubmission(result, request.outputTool.name);
      }
      return result.content
        .flatMap((part) =>
          part.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
        )
        .join('')
        .trim();
    },
    /**
     * 정리는 consolidation-agent.ts의 독립 Agent와 컨텍스트 압축을 거치고, 나머지 호출자는 tool-loop.ts의
     * 턴 루프를 그대로 쓴다. 둘 다 여기에서 런타임 수준의 모델 해석을 바인딩한다.
     */
    async runToolLoop(request: MemoryToolLoopRequest): Promise<MemoryToolLoopResult> {
      const shared = {
        resolve: () => resolve(request.reasoningEffort, request.modelName, true),
        nowMs: input.nowMs,
        diagnosticEvent: input.diagnosticEvent,
        modelCalls: input.modelCalls,
      };
      if (request.executionMode !== 'consolidation-agent')
        return runMemoryToolLoop({ ...shared, request });
      if (!input.createContextCompactor) throw new Error('memory-context-compactor-missing');
      return runConsolidationAgent({
        ...shared,
        request,
        createContextCompactor: input.createContextCompactor,
      });
    },
  };
}
