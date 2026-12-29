import type { MemoryDiagnosticRecorder } from './contracts/diagnostics.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open } from 'node:fs/promises';
import { join } from 'node:path';

const MEMORIES_DIR = 'memories';
/** 상세 로그 디렉터리(dataDir 기준 상대 경로, 보고서 링크에서 재사용하기 쉽도록 슬래시 사용). V2는 memories/만 쓰며, Reset과 보존 정리는 scopes/, tmp/, 사용자 프로필 마이그레이션 사본 legacy/user.md에만 적용된다. */
export const MEMORY_DIAGNOSTICS_DIR = `${MEMORIES_DIR}/logs`;

interface RunContext {
  readonly enabled: boolean;
  readonly runId: string;
  readonly parentRunId?: string;
  readonly fileName: string;
  sequence: number;
}
interface StepContext {
  readonly run: RunContext;
  readonly spanId?: string;
}

/** 완전한 로컬 디버그 기록. 업무 호출은 결과만 관찰하며 로그 실패는 따로 강등 처리한다. */
export class MemoryDiagnostics implements MemoryDiagnosticRecorder {
  private readonly context = new AsyncLocalStorage<StepContext>();
  private pending: Promise<void> = Promise.resolve();
  private warned = false;

  constructor(
    private readonly options: {
      readonly dataDir: string;
      readonly enabled: () => boolean;
      readonly nowMs: () => number;
    },
  ) {}

  async run<T>(
    operation: string,
    request: unknown,
    work: () => Promise<T>,
    newRun = false,
  ): Promise<T> {
    const parent = this.context.getStore();
    const run = newRun || !parent ? this.newRun(parent?.run.runId) : parent.run;
    if (!run.enabled) return this.context.run({ run }, work);
    const spanId = randomUUID();
    const parentSpanId = newRun ? undefined : parent?.spanId;
    const startedAtMs = this.options.nowMs();
    return this.context.run({ run, spanId }, async () => {
      this.event('operation.started', { operation, request, parentSpanId });
      try {
        const result = await work();
        this.event('operation.completed', {
          operation,
          result,
          durationMs: this.options.nowMs() - startedAtMs,
        });
        return result;
      } catch (error) {
        this.event('operation.failed', {
          operation,
          error,
          durationMs: this.options.nowMs() - startedAtMs,
        });
        throw error;
      } finally {
        await this.flush();
      }
    });
  }

  event(event: string, payload: unknown): string | undefined {
    try {
      const current = this.context.getStore();
      const run = current?.run ?? this.newRun();
      if (!run.enabled) return undefined;
      const eventId = randomUUID();
      const record = {
        version: 1,
        timestampMs: this.options.nowMs(),
        runId: run.runId,
        parentRunId: run.parentRunId,
        spanId: current?.spanId,
        sequence: ++run.sequence,
        eventId,
        event,
        payload,
      };
      // 호출 시점의 메시지 스냅샷을 고정하므로, 이후 모델 루프가 messages를 덧붙여도 기록된 요청은 바뀌지 않는다.
      const line = `${JSON.stringify(record, diagnosticJson)}\n`;
      this.pending = this.append(this.pending, run.fileName, line);
      return eventId;
    } catch (error) {
      this.warn(error);
      return undefined;
    }
  }

  async flush(): Promise<void> {
    await this.pending;
  }

  private newRun(parentRunId?: string): RunContext {
    const enabled = this.options.enabled();
    if (!enabled) return { enabled: false, runId: '', fileName: '', sequence: 0 };
    const runId = randomUUID();
    return {
      enabled,
      runId,
      parentRunId,
      fileName: `${this.options.nowMs()}-${runId}.jsonl`,
      sequence: 0,
    };
  }

  private async append(previous: Promise<void>, fileName: string, line: string): Promise<void> {
    await previous;
    try {
      const root = join(this.options.dataDir, MEMORIES_DIR);
      const dir = join(this.options.dataDir, MEMORY_DIAGNOSTICS_DIR);
      await mkdir(this.options.dataDir, { recursive: true });
      await assertDirectory(this.options.dataDir);
      await mkdir(root, { recursive: true });
      await assertDirectory(root);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await assertDirectory(dir);
      const handle = await open(
        join(dir, fileName),
        constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | constants.O_NOFOLLOW,
        0o600,
      );
      try {
        await handle.writeFile(line, 'utf8');
      } finally {
        await handle.close();
      }
    } catch (error) {
      this.warn(error);
    }
  }

  private warn(error: unknown): void {
    if (this.warned) return;
    this.warned = true;
    process.emitWarning('Memory diagnostic logs could not be written.', {
      code: 'MEMORY_DIAGNOSTICS_WRITE_FAILED',
      detail: `directory=${join(this.options.dataDir, MEMORY_DIAGNOSTICS_DIR)}; error=${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

async function assertDirectory(path: string): Promise<void> {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Unsafe diagnostic directory');
}

function diagnosticJson(_key: string, value: unknown): unknown {
  if (value instanceof Error)
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
      code: Reflect.get(value, 'code'),
      cause: value.cause,
    };
  if (value instanceof Set) return [...value];
  if (value instanceof Map) return Object.fromEntries(value);
  if (typeof value === 'bigint') return value.toString();
  return value;
}

/** Promise 형 port에만 쓴다. 프록시는 원래 수신 객체와 원래 반환값을 유지하며 메서드별로 입력과 출력을 기록한다. */
export function traceMemoryPort<T extends object>(
  trace: MemoryDiagnosticRecorder,
  name: string,
  port: T,
): T {
  const methods = new Map<PropertyKey, unknown>();
  return new Proxy(port, {
    get(target, key, receiver) {
      const method = Reflect.get(target, key, receiver);
      if (typeof method !== 'function') return method;
      if (!methods.has(key))
        methods.set(key, (...args: unknown[]) =>
          trace.run(`${name}.${String(key)}`, args, () => Reflect.apply(method, target, args)),
        );
      return methods.get(key);
    },
  });
}
