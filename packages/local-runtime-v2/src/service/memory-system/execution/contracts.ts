type MemoryExecutionStage = 'migration' | 'capture' | 'consolidation';
export interface MemoryExecutionTaskInput {
  readonly stage: MemoryExecutionStage;
  readonly operation: 'migrate' | 'capture' | 'rebuild';
  readonly sourceRef: string;
  readonly sourceRevision?: string;
}
interface MemoryExecutionCursor {
  readonly startedAtMs: number;
  readonly taskId: string;
}
export interface MemoryExecutionListInput {
  readonly stage?: MemoryExecutionStage;
  readonly sourceRef?: string;
  readonly startedAfterMs?: number;
  readonly limit?: number;
  readonly before?: MemoryExecutionCursor;
}
interface MemoryExecutionTask {
  readonly taskId: string;
  readonly stage: string;
  readonly operation: string;
  readonly sourceRef: string | null;
  readonly sourceRevision: string | null;
  /** 과거 미리보기 마이그레이션의 임시 식별자. 조용한 마이그레이션은 더는 만들지 않으며 이전 기록은 원래 값을 유지한다. */
  readonly previewId: string | null;
  readonly startedAtMs: number;
  readonly finishedAtMs: number | null;
  readonly status: string;
  readonly reason: string | null;
}
export interface MemoryExecutionCall {
  readonly callId: string;
  readonly taskId: string;
  readonly ordinal: number;
  readonly sourceRef: string | null;
  readonly model: string;
  readonly reasoningEffort: string;
  readonly startedAtMs: number;
  readonly finishedAtMs: number | null;
  readonly stopReason: string | null;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly cacheReadTokens: number | null;
  readonly cacheWriteTokens: number | null;
  readonly totalTokens: number | null;
}
export interface MemoryExecutionUsage {
  readonly requestCount: number;
  readonly finishedCount: number;
  readonly missingUsageCount: number;
  readonly incomplete: boolean;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly cacheReadTokens: number | null;
  readonly cacheWriteTokens: number | null;
  readonly totalTokens: number | null;
}
interface MemoryExecutionSummary extends MemoryExecutionTask {
  readonly missingCompletion: boolean;
  readonly usage: MemoryExecutionUsage;
}
export interface MemoryExecutionQuery {
  listTasks(input?: MemoryExecutionListInput): {
    readonly tasks: readonly MemoryExecutionSummary[];
    readonly nextCursor?: MemoryExecutionCursor;
  };
  getTask(taskId: string):
    | (MemoryExecutionSummary & {
        readonly calls: readonly (MemoryExecutionCall & { readonly missingUsage: boolean })[];
      })
    | null;
}

/** 도메인 조립에서 주입하는 실행 기록 능력. */
export interface MemoryExecutionRecorder {
  readonly query: MemoryExecutionQuery;
  run<T extends { readonly status: string; readonly reason?: string }>(
    input: MemoryExecutionTaskInput,
    action: () => Promise<T>,
  ): Promise<T>;
  withSource<T>(sourceRef: string, action: () => Promise<T>): Promise<T>;
}
