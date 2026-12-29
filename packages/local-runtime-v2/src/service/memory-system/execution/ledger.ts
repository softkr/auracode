import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AppDb } from '../../../infra/db/client.js';
import {
  memoryExecutionCalls as calls,
  memoryExecutionTasks as tasks,
} from '../../../infra/db/schema/memory-executions.js';
import type { MemoryModelCallObserver } from '../model-call/observed-call.js';
import type { MemoryExecutionTaskInput } from './contracts.js';
import { createMemoryExecutionQuery } from './query.js';

interface TaskContext {
  readonly taskId: string;
  ordinal: number;
  writeFailed: boolean;
}
interface ExecutionContext {
  readonly task: TaskContext;
  readonly sourceRef: string;
}
/** 메타데이터 쓰기 실패는 반드시 명시적으로 전달해야 하며, 도메인 계층의 모델 오류 분류가 장부 장애를 가려서는 안 된다. */
class MemoryExecutionWriteError extends Error {
  constructor() {
    super('memory-execution-write-failed');
  }
}
export class MemoryExecutionLedger {
  private readonly context = new AsyncLocalStorage<ExecutionContext>();
  readonly query;
  constructor(
    private readonly db: AppDb,
    private readonly nowMs: () => number = Date.now,
  ) {
    this.query = createMemoryExecutionQuery(db);
  }
  private write<T>(action: () => T): T {
    const task = this.context.getStore()?.task;
    if (task?.writeFailed) throw new MemoryExecutionWriteError();
    try {
      return action();
    } catch {
      if (task) task.writeFailed = true;
      throw new MemoryExecutionWriteError();
    }
  }
  async run<T extends { readonly status: string; readonly reason?: string }>(
    input: MemoryExecutionTaskInput,
    action: () => Promise<T>,
  ): Promise<T> {
    const taskId = randomUUID();
    this.write(() =>
      this.db
        .insert(tasks)
        .values({ ...input, taskId, startedAtMs: this.nowMs(), status: 'started' })
        .run(),
    );
    const task: TaskContext = { taskId, ordinal: 0, writeFailed: false };
    return this.context.run({ task, sourceRef: input.sourceRef }, async () => {
      let result: T;
      try {
        result = await action();
      } catch (error) {
        this.write(() =>
          this.db
            .update(tasks)
            .set({ status: 'failed', reason: 'execution-threw', finishedAtMs: this.nowMs() })
            .where(eq(tasks.taskId, taskId))
            .run(),
        );
        throw error;
      }
      this.write(() =>
        this.db
          .update(tasks)
          .set({
            status: result.status,
            reason: result.reason ?? null,
            finishedAtMs: this.nowMs(),
          })
          .where(eq(tasks.taskId, taskId))
          .run(),
      );
      return result;
    });
  }
  withSource<T>(sourceRef: string, action: () => Promise<T>): Promise<T> {
    const context = this.context.getStore();
    if (!context) throw new Error('memory-execution-context-missing');
    return this.context.run({ ...context, sourceRef }, action);
  }
  readonly modelCalls: MemoryModelCallObserver = {
    started: (input) => {
      const context = this.context.getStore();
      if (!context) throw new Error('memory-execution-context-missing');
      const callId = randomUUID();
      this.write(() =>
        this.db
          .insert(calls)
          .values({
            callId,
            taskId: context.task.taskId,
            ordinal: ++context.task.ordinal,
            sourceRef: context.sourceRef,
            ...input,
          })
          .run(),
      );
      return callId;
    },
    finished: (callId, result) => {
      this.write(() =>
        this.db
          .update(calls)
          .set({
            finishedAtMs: result.finishedAtMs,
            stopReason: result.stopReason,
            inputTokens: result.usage?.input ?? null,
            outputTokens: result.usage?.output ?? null,
            cacheReadTokens: result.usage?.cacheRead ?? null,
            cacheWriteTokens: result.usage?.cacheWrite ?? null,
            totalTokens: result.usage?.totalTokens ?? null,
          })
          .where(eq(calls.callId, callId))
          .run(),
      );
    },
  };
}
