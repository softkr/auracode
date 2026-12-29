/**
 * 관리형 전면 bash(데스크톱 runManagedForegroundLocalBash에 맞춤): 명령은 처음부터 compute 백그라운드 프로세스로 시작하고, 전면은
 * 최대 softYieldMs(60s)를 기다린다.
 *
 * - 그사이 끝남: 먼저 `markDelivered`로 전달 완료를 표시한 뒤(결과는 전면에서 모델에 넘기므로 백그라운드 완료 알림에 넣지 않음) 출력을 다시 읽어,
 *   exec 경로 형식(pi bash 도구 재생)으로 반환한다. pi가 잘랐으면 task_output 읽기 안내를 붙인다(데스크톱과 같음). 출력 읽기에 실패하면
 *   failed를 반환하고 task_output을 가리킨다.
 * - 시간이 되어도 실행 중: 프로세스는 계속 실행하고 auto_promoted와 task id를 반환하며 프로세스를 다시 시작하지 않는다. 명령 시간은 시작부터 계산하며 백그라운드 전환 시 초기화하지 않는다.
 * - 대기 중 취소됨: 백그라운드 프로세스를 멈추고 전달 완료를 표시한 뒤(데스크톱과 같음) AbortError를 던진다.
 * - 시작 실패이고 취소되지 않음: `canFallback`이 exec로 바꿀 수 있다고 판정하면 `onFallback`을 호출하고 unavailable을 반환하며, core bash는
 *   일반 전면 명령으로 exec를 쓴다. 판정할 수 없으면 failed를 반환하고 두 번째 실행은 하지 않는다.
 * - 폴링: 기다린 뒤 조회하며 간격은 250ms부터 두 배씩 늘려 최대 1s. 조회 실패는 실행 중으로 처리한다.
 * - 출력: 한 번에 1MiB씩 최대 8MiB를 읽고(exec 출력 상한과 같음) 넘으면 잘림으로 기록한다. stdout과 stderr는 이미 합쳐져 있다.
 * - 시간 초과: 상태가 timeout이거나, 종료 코드가 124(compute가 `timeout`으로 명령을 감쌈)이고 명령 시간을 다 채운 경우.
 */
import {
  runPiBash,
  type CoreBashAdapter,
  type CoreBashContext,
  type CoreBashManagedForegroundResult,
  type PiBashResult,
} from '@mavis/agent-tools/core-tools';

import type {
  BackgroundProcessHandle,
  BackgroundPromoteOptions,
  BackgroundSpawnOptions,
} from './contracts.js';
import { isPtcChildContext, setBashFullOutput } from './full-output.js';
import {
  createReplayBashOperations,
  OUTPUT_TRUNCATED_NOTICE,
  type FinishedBashRun,
} from './pi-operations.js';

type RunManagedForeground = NonNullable<CoreBashAdapter<CoreBashContext>['runManagedForeground']>;
type ProcessStatus = Awaited<ReturnType<BackgroundProcessHandle['status']>>;

export interface ManagedForegroundOptions {
  /** 명령의 cwd, 즉 workspace.root. */
  readonly root: string;
  readonly spawn: (
    command: string,
    opts: BackgroundSpawnOptions,
  ) => Promise<BackgroundProcessHandle>;
  /** 명령이 끝났거나 취소되어 완료 알림이 더는 필요 없을 때 호출한다. 예외를 던지면 안 된다. */
  readonly markDelivered: (taskId: string) => Promise<void>;
  /** 백그라운드 프로세스 시작에 실패해 exec로 바꿀 때 호출한다. */
  readonly onFallback?: (error: unknown) => void;
  /** 백그라운드 프로세스 시작에 실패한 뒤 exec로 바꿀 수 있는지 여부. 기본은 가능. 명령이 이미 실행 중일 수 있으면 false를 반환해야 한다. */
  readonly canFallback?: (error: unknown) => boolean;
}

const FIRST_POLL_MS = 250;
const MAX_POLL_MS = 1_000;
const READ_CHUNK_BYTES = 1024 * 1024;
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024;
/** `timeout` 명령이 시간 초과로 종료할 때의 종료 코드. */
const TIMEOUT_EXIT_CODE = 124;

/** 시작된 관리형 명령 하나. `timeoutSeconds`를 생략하면 compute가 정한다. */
interface ManagedRun {
  readonly handle: BackgroundProcessHandle;
  readonly command: string;
  readonly timeoutSeconds?: number;
  readonly startedAt: number;
}

export function createManagedForeground(options: ManagedForegroundOptions): RunManagedForeground {
  return async (ctx, input, softYieldMs, signal) => {
    const startedAt = Date.now();
    const started = await startOrFallback(options, input.command, {
      cwd: options.root,
      ...(input.timeout ? { timeoutMs: input.timeout * 1000 } : {}),
      turnId: ctx.turnId,
      ...(ctx.toolCallId ? { toolCallId: ctx.toolCallId } : {}),
      ...(signal ? { signal } : {}),
      executionMode: 'managed_foreground',
      ...bashTaskDescription(input),
    });
    if ('result' in started) return started.result;
    const { handle } = started;
    const status = await waitForExit(handle, startedAt + softYieldMs, signal);
    if (status === 'aborted') {
      await stopQuietly(handle);
      if (!handle.promote) await options.markDelivered(handle.id);
      throw abortError(signal);
    }
    if (!status) return promoteRunningHandle(handle, startedAt, signal);
    if (!handle.promote) await options.markDelivered(handle.id);
    const run = { handle, command: input.command, startedAt };
    return foregroundResult(
      options.root,
      input.timeout ? { ...run, timeoutSeconds: input.timeout } : run,
      status,
      ctx,
    );
  };
}

async function promoteRunningHandle(
  handle: BackgroundProcessHandle,
  startedAt: number,
  signal: AbortSignal | undefined,
): Promise<CoreBashManagedForegroundResult> {
  if (!handle.promote) return { status: 'auto_promoted', taskId: handle.id };
  try {
    const taskId = await handle.promote({ mode: 'auto_promoted', startedAtMs: startedAt });
    return { status: 'auto_promoted', taskId };
  } catch (error) {
    if (signal?.aborted) {
      await stopQuietly(handle);
      throw abortError(signal);
    }
    const reason = error instanceof Error ? error.message : String(error);
    return {
      status: 'failed',
      errorMessage: `Command (${handle.id}) is still running in the sandbox after 60s, but registering its background task failed: ${reason}. Check its output files or process state before running it again.`,
    };
  }
}

/**
 * core bash는 description을 생략하면 명령 자체로 채운다. 모델이 다른 설명을 줄 때만 compute에 넘기고,
 * 아니면 compute가 자체 표시 이름을 유지한다.
 */
export function bashTaskDescription(input: {
  readonly command: string;
  readonly description?: string;
}): Pick<BackgroundSpawnOptions, 'description'> {
  const description = input.description?.trim();
  return description && description !== input.command.trim() ? { description } : {};
}

async function startOrFallback(
  options: ManagedForegroundOptions,
  command: string,
  spawnOptions: BackgroundSpawnOptions,
): Promise<
  | { readonly handle: BackgroundProcessHandle }
  | { readonly result: CoreBashManagedForegroundResult }
> {
  try {
    return { handle: await options.spawn(command, spawnOptions) };
  } catch (error) {
    if (spawnOptions.signal?.aborted) throw abortError(spawnOptions.signal);
    if (options.canFallback?.(error) === false) {
      return {
        result: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      };
    }
    options.onFallback?.(error);
    return { result: { status: 'unavailable' } };
  }
}

/** `deadline`까지 폴링한다: 끝나면 그때의 상태를 반환하고, 아직 실행 중이면 undefined를 반환한다. */
async function waitForExit(
  handle: BackgroundProcessHandle,
  deadline: number,
  signal: AbortSignal | undefined,
): Promise<ProcessStatus | 'aborted' | undefined> {
  let interval = FIRST_POLL_MS;
  while (Date.now() < deadline) {
    if (await sleep(Math.min(interval, deadline - Date.now()), signal)) return 'aborted';
    const status = await currentStatus(handle);
    if (signal?.aborted) return 'aborted';
    if (status && status.state !== 'running') return status;
    interval = Math.min(interval * 2, MAX_POLL_MS);
  }
  return signal?.aborted ? 'aborted' : undefined;
}

/** `ms` 밀리초를 기다린다. 취소되면 일찍 true를 반환한다. */
function sleep(ms: number, signal: AbortSignal | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(true);
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(false);
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function currentStatus(handle: BackgroundProcessHandle): Promise<ProcessStatus | undefined> {
  try {
    return await handle.status();
  } catch {
    return undefined;
  }
}

async function stopQuietly(handle: BackgroundProcessHandle): Promise<void> {
  try {
    await handle.stop('Command aborted');
  } catch {
    // 프로세스가 이미 끝났을 수 있다. 취소는 그대로 진행한다.
  }
}

/** 데스크톱 managedBashAbortError와 같다: 신호에 담긴 AbortError를 그대로 쓰고, 없으면 취소 원인으로 새로 만든다. */
function abortError(signal: AbortSignal | undefined): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error && reason.name === 'AbortError') return reason;
  const message = reason instanceof Error ? reason.message : String(reason ?? 'Operation aborted');
  const error = new Error(message);
  error.name = 'AbortError';
  return error;
}

async function foregroundResult(
  root: string,
  run: ManagedRun,
  status: ProcessStatus,
  ctx: CoreBashContext,
): Promise<CoreBashManagedForegroundResult> {
  let output: { readonly text: string; readonly truncated: boolean };
  try {
    output = await readOutput(run.handle);
  } catch (error) {
    return failedOutputReadResult(run, error);
  }
  // A PTC child gets the whole output back in memory (same exit as the exec
  // path): pi keeps only a head+tail preview and there is no output file on
  // this host. The truncation notice is part of what pi accumulated, so the
  // rebuilt text carries it too.
  if (isPtcChildContext(ctx)) {
    setBashFullOutput(
      ctx,
      output.truncated ? `${output.text}${OUTPUT_TRUNCATED_NOTICE}` : output.text,
      output.truncated,
    );
  }
  const timedOut = isTimedOut(run, status);
  const finished: FinishedBashRun = {
    output: output.text,
    outputTruncated: output.truncated,
    timedOut,
    exitCode: timedOut || status.state !== 'exited' ? null : (status.exitCode ?? null),
  };
  const result = await runPiBash(
    root,
    { command: run.command, ...(run.timeoutSeconds ? { timeout: run.timeoutSeconds } : {}) },
    { createOperations: () => createReplayBashOperations(finished), persistOutput: false },
  );
  const isTruncated =
    (result.details?.truncation as { truncated?: unknown } | undefined)?.truncated === true;
  const taskId = await resolveCompletedTaskId(run, isTruncated, Boolean(result.isError));
  return completedResult(taskId, result);
}

async function failedOutputReadResult(
  run: ManagedRun,
  error: unknown,
): Promise<CoreBashManagedForegroundResult> {
  const reason = error instanceof Error ? error.message : String(error);
  const taskId = run.handle.promote
    ? await promoteQuietly(run.handle, {
        mode: 'managed_foreground',
        startedAtMs: run.startedAt,
        settledStatus: 'failed',
        delivered: true,
      })
    : run.handle.id;
  return {
    status: 'failed',
    ...(taskId ? { taskId } : {}),
    errorMessage: taskId
      ? `The command finished but its output could not be read: ${reason}. Use task_output with task_id=${taskId} to read it.`
      : `The command finished but its output could not be read: ${reason}.`,
  };
}

async function resolveCompletedTaskId(
  run: ManagedRun,
  isTruncated: boolean,
  isError: boolean,
): Promise<string | undefined> {
  if (!run.handle.promote) return run.handle.id;
  if (!isTruncated) return undefined;
  return promoteQuietly(run.handle, {
    mode: 'managed_foreground',
    startedAtMs: run.startedAt,
    settledStatus: isError ? 'failed' : 'succeeded',
    delivered: true,
  });
}

async function promoteQuietly(
  handle: BackgroundProcessHandle,
  opts: BackgroundPromoteOptions,
): Promise<string | undefined> {
  try {
    const taskId = await handle.promote?.(opts);
    return taskId || undefined;
  } catch {
    return undefined;
  }
}

/** 백그라운드 프로세스의 출력을 처음부터 읽는다. 최대 {@link MAX_OUTPUT_BYTES}. */
async function readOutput(
  handle: BackgroundProcessHandle,
): Promise<{ readonly text: string; readonly truncated: boolean }> {
  let text = '';
  let offset = 0;
  while (offset < MAX_OUTPUT_BYTES) {
    const page = await handle.readOutput(
      offset,
      Math.min(READ_CHUNK_BYTES, MAX_OUTPUT_BYTES - offset),
    );
    text += page.chunk;
    if (!page.truncated || page.nextOffset <= offset) return { text, truncated: false };
    offset = page.nextOffset;
  }
  return { text, truncated: true };
}

function isTimedOut(run: ManagedRun, status: ProcessStatus): boolean {
  if (status.state === 'timeout') return true;
  if (status.exitCode !== TIMEOUT_EXIT_CODE || run.timeoutSeconds === undefined) return false;
  return Date.now() - run.startedAt >= run.timeoutSeconds * 1000;
}

/** pi가 출력을 잘랐고 정식 백그라운드 taskId가 이미 있으면, 데스크톱처럼 전체 출력을 읽는 방법을 붙인다. */
function completedResult(
  taskId: string | undefined,
  result: PiBashResult,
): CoreBashManagedForegroundResult {
  const truncation = result.details?.truncation as { truncated?: unknown } | undefined;
  const text =
    truncation?.truncated === true && taskId
      ? `${result.text}\n\n[Full output: task_output with task_id=${taskId}; continue with next_offset (log file bytes).]`
      : result.text;
  return {
    status: 'completed',
    ...(taskId ? { taskId } : {}),
    text,
    ...(result.details ? { details: result.details } : {}),
    ...(result.isError ? { isError: true } : {}),
  };
}
