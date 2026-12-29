/** 하위 모델 호출의 포트 타입(§5.4). 구현은 model-call/completion.ts에 있다. */
import type { Tool } from '@earendil-works/pi-ai';
import type { MemoryToolLoopRequest, MemoryToolLoopResult } from '../model-call/contracts.js';
import type { ResolvedModelContract } from '../contracts.js';

export type MemoryModelKind = 'capture' | 'consolidation' | 'migration';

/** 통제되는 Prompt 자산 읽기. kind는 `assets/agents/memory-v2-*.md`와 일대일로 대응한다. */
export type MemoryPromptReader = (kind: MemoryModelKind) => Promise<string>;

/** runtime의 LLM 인프라가 제공하는 하위 모델 호출 능력. */
export interface MemoryModelCompletion {
  resolveModel(input: {
    readonly kind: MemoryModelKind;
    readonly modelName?: string;
    readonly reasoningEffort: ResolvedModelContract['reasoningEffort'];
  }): Promise<{
    readonly modelName: string;
    readonly parameters: Readonly<Record<string, string | number | boolean>>;
    /** 모델에 등록된 전체 컨텍스트 창. 입력 예산은 출력 공간을 남겨 두므로 둘을 더한 값은 창과 같지 않다. */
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
    /** 종료형 제출 도구. 매개변수가 반환값이며 이후 도구 루프는 없다. */
    readonly outputTool?: Tool;
  }): Promise<unknown>;
  /**
   * §5.6 INIT / INCREMENTAL의 다중 턴 도구 편집: 모델이 주어진 도구 경계 안에서 스스로 편집하게 하고, 모델이
   * 더는 도구를 호출하지 않거나(완료로 간주) 예산 상한에 닿을 때까지 진행한다. 정리는 executionMode=consolidation-agent를 사용하며,
   * 물리 요청 단위로 예산을 계산하고 컨텍스트를 압축할 수 있다. 모델 오류는 예외로 던져 gateway가 일괄 분류한다.
   * 결과는 본문을 담지 않으며, 편집 효과는 작업 디렉터리 내용이 기준이다.
   */
  runToolLoop(input: MemoryToolLoopRequest): Promise<MemoryToolLoopResult>;
}
