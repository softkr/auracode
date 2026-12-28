/** 底层模型调用的端口类型（§5.4）；实现在 model-call/completion.ts。 */
import type { Tool } from '@earendil-works/pi-ai';
import type { MemoryToolLoopRequest, MemoryToolLoopResult } from '../model-call/contracts.js';
import type { ResolvedModelContract } from '../contracts.js';

export type MemoryModelKind = 'capture' | 'consolidation' | 'migration';

/** 受控 Prompt 资产读取。kind 与 `assets/agents/memory-v2-*.md` 一一对应。 */
export type MemoryPromptReader = (kind: MemoryModelKind) => Promise<string>;

/** 底层模型调用能力，由 runtime 的 LLM 基础设施提供。 */
export interface MemoryModelCompletion {
  resolveModel(input: {
    readonly kind: MemoryModelKind;
    readonly modelName?: string;
    readonly reasoningEffort: ResolvedModelContract['reasoningEffort'];
  }): Promise<{
    readonly modelName: string;
    readonly parameters: Readonly<Record<string, string | number | boolean>>;
    /** 模型登记的完整上下文窗口；输入预算会为输出预留空间，两者相加不等于窗口。 */
    readonly contextWindow: number;
    readonly maxInputTokens: number;
    readonly maxOutputTokens: number;
  }>;
  complete(input: {
    readonly kind: MemoryModelKind;
    readonly modelName: string;
    readonly reasoningEffort: ResolvedModelContract['reasoningEffort'];
    readonly systemPrompt: string;
    readonly canonicalPayloadJson: string;
    readonly maxOutputTokens: number;
    readonly signal: AbortSignal;
    /** 终止型提交工具；参数作为返回值，无后续工具循环。 */
    readonly outputTool?: Tool;
  }): Promise<unknown>;
  /**
   * §5.6 INIT / INCREMENTAL 的多轮工具编辑：驱动模型在给定工具边界内自主编辑，直到模型
   * 不再发出工具调用（视为完成）或触达预算上限。整理用 executionMode=consolidation-agent，
   * 按物理请求计预算并可压缩上下文。模型错误以异常抛出，由 gateway 统一分类；
   * 结果不携带正文——编辑效果以工作目录内容为准。
   */
  runToolLoop(input: MemoryToolLoopRequest): Promise<MemoryToolLoopResult>;
}
