/**
 * ComputeEnvironment에서 core 도구(read / write / edit / bash / grep / glob)를 파생한다. 도구 def,
 * 결과 형식, 처리 로직은 데스크톱 구현(@mavis/agent-tools/core-tools)을 그대로 재사용하며, IO는
 * createComputeToolHost를 거쳐 compute의 fs / process에 연결한다.
 *
 * - kind = 'none'이거나 fs가 없으면 어떤 도구도 제공하지 않고, process가 없으면 read / write / edit만 제공한다.
 * - 데스크톱 전용 능력은 capabilities에 따라 끈다: 백그라운드 bash는 backgroundProcess가 참이고 compute가
 *   spawnBackground를 제공할 때만 열고, 아니면 schema에서 run_in_background를 뺀다. host trash, 하위 프로세스 환경 정화,
 *   권한 실행 계획, srt 샌드박스는 연결하지 않는다. bash 출력은 harness 호스트에 저장하지 않는다.
 * - 백그라운드 명령의 시간과 완료 방식, 전면 명령 하나의 상한은 호스트가 options로 준다(클라우드는 AS의 1800s와 다음 턴
 *   알림, ExecuteShell 동기 상한 270s). schema와 도구 결과에는 실제 값을 쓰며, 생략하면 데스크톱 관례를 따른다. 백그라운드 명령에는 이를
 *   시작한 turn과 tool call을 붙인다.
 * - 호스트가 backgroundBash.autoBackground를 주면 전면 명령은 관리형 전면 실행(managed-bash.ts)을 거친다: 60s 안에 끝나면 전면
 *   결과로 반환하고, 아니면 프로세스를 다시 시작하지 않고 백그라운드 작업으로 바꾼다. run_code 안의 bash 하위 호출은 백그라운드로 바꾸지 않는다. 주지 않으면 전면 명령은 exec를 쓴다.
 * - `~`는 workspace.home 기준으로 펼친다: pi의 파일 도구는 harness 프로세스의 home으로 펼치므로, read / write /
 *   edit의 경로는 core에 넘기기 전에 미리 펼친다. home이 없으면 오류다.
 * - reservedPaths는 read / write / edit / grep / glob에 적용한다. bash는 막지 않는다(알려진 제한).
 * - grep의 files_with_matches는 파일 이름순으로 고정 정렬한다. 데스크톱 프로덕션은 mtime으로 정렬하지만 compute에서는 하나씩 stat하는 비용이 크다.
 * - 도구 실행이 끝날 때마다(성공이든 예외든) `onInvocationEnd()`를 한 번 호출한다. 이것이 예외를 던지면 이번 도구 호출은 실패한다.
 * - read의 비디오 읽기는 도구 컨텍스트의 parentAgentConfig.model.capabilities로 게이팅하며(support_video,
 *   max_video_bytes_inline, max_request_body_bytes), v1 CloudReadTool과 같은 helper를 함께 쓴다.
 *   harness는 준비한 agentConfig를 parentAgentConfig로 쓰므로 Host는 준비할 때 model.capabilities를 유지해야 한다.
 */
import {
  defineRuntimeTool,
  type RuntimeTool,
  type ToolDefinition,
  type ToolExecutionContext,
  type ToolImpl,
} from '@mavis/agent-core/tools';
import {
  CoreBashTool,
  CoreEditTool,
  CoreGlobTool,
  CoreGrepTool,
  CoreReadTool,
  CoreWriteTool,
  createBashToolSchema,
  expandHomePath,
  LocalBashToolDef,
  LocalEditToolDef,
  LocalGlobToolDef,
  LocalGrepToolDef,
  LocalReadToolDef,
  LocalWriteToolDef,
  type CoreBashAdapter,
  type CoreBashBackgroundCompletion,
  type CoreBashContext,
  type CoreToolHost,
} from '@mavis/agent-tools/core-tools';
import type { TSchema } from '@sinclair/typebox';

import { createReservedPathGuard } from './compute-paths.js';
import type { ComputeEnvironment, ComputeProcess } from './contracts.js';
import { createComputeToolHost } from './core-tool-host.js';
import type { InvocationFsController } from './invocation-fs-cache.js';
import { bashFullOutputCapture, isPtcChildContext, readBashFullOutput } from './full-output.js';
import { bashTaskDescription, createManagedForeground } from './managed-bash.js';
import { createBashOperations } from './pi-operations.js';

export interface ComputeToolOptions {
  /**
   * workspace.root 기준 harness 보존 디렉터리(클라우드 = compute_binding.reserved_dirs):
   * 파일 계열 작업은 접근을 거부하고 검색 결과에서 걸러낸다. bash는 막지 않는다(알려진 제한).
   */
  readonly reservedPaths?: readonly string[];
  /** 백그라운드 bash의 호스트 관례. 생략하면 timeout_ms를 주지 않을 때 1시간이 상한, 주면 최대 24시간이며 완료 후 자동으로 이어 실행한다. */
  readonly backgroundBash?: ComputeBackgroundBash;
  /**
   * 전면 명령 하나(exec 경로)의 시간 상한(초). 일반 전면 실행은 이것과 300s 중 작은 값을 쓰고, run_code 안의 bash 하위 호출은
   * 이 값 자체를 쓴다. 넘으면 실제 상한으로 낮추고 결과에 설명한다. 생략하면 일반 전면 실행은 300s, 하위 호출은 프로그램 마감 시각만 따른다.
   */
  readonly maxForegroundTimeoutSeconds?: number;
  /**
   * PTC 하위 호출 bash 전문 출구의 계수 출구(`ptc_child_bash_full_output_total{outcome}`).
   * 생략하면 계측하지 않는다. 횟수와 열거값만 기록하며 내용, 매개변수, 경로는 기록하지 않는다.
   */
  readonly metrics?: {
    counter(name: string, value: number, labels?: Record<string, string>): void;
  };
}

interface ComputeBackgroundBash {
  /** 명시적 백그라운드 명령의 기본 시간이자 상한(초). */
  readonly timeoutSeconds: number;
  /** 명령이 끝난 뒤 모델이 알게 되는 방식: 다음 턴의 백그라운드 알림, 또는 task_output으로 직접 확인. */
  readonly completion: CoreBashBackgroundCompletion;
  /** 전면 명령이 60s 안에 끝나지 않으면 백그라운드 작업으로 바꾼다. 생략하면 전면 명령은 exec만 쓴다. */
  readonly autoBackground?: ComputeAutoBackground;
}

interface ComputeAutoBackground {
  /** 관리형 전면 명령의 기본 시간이자 상한(초). 전면과 백그라운드를 합한다. */
  readonly timeoutSeconds: number;
  /** 60s 안에 끝났거나 취소된 명령은 이미 전면에서 모델에 넘겼으므로 백그라운드 완료 알림에 넣지 않는다. 예외를 던지면 안 된다. */
  markDelivered(taskId: string): Promise<void>;
  /** 백그라운드 프로세스 시작에 실패해 exec로 바꿀 때 호출한다. */
  onFallback?(error: unknown): void;
  /** 백그라운드 프로세스 시작에 실패한 뒤 exec로 바꿀 수 있는지 여부. 기본은 가능. 명령이 이미 실행 중일 수 있으면 false를 반환해야 한다. */
  canFallback?(error: unknown): boolean;
}

/**
 * 호스트 `prepareBashTools`용: 이번 Turn이 백그라운드 출력을 소비할 수 없으면(native task_output 없음) harness는 bash의 명시적 또는 자동 백그라운드 전환을 허용하지 않고,
 * builtin bash를 백그라운드가 없는 schema로 바꾸며 호스트의 전면 명령 상한을 적는다. 다른 출처의 같은 이름 도구는 고치지 않는다.
 */
export function prepareComputeBashTools(
  tools: readonly RuntimeTool[],
  background: boolean,
  maxForegroundTimeoutSeconds?: number,
): readonly RuntimeTool[] {
  if (background) return tools;
  return tools.map((tool) =>
    tool.def.name === LocalBashToolDef.name &&
    (tool.source === undefined || tool.source === 'builtin')
      ? {
          ...tool,
          def: {
            ...tool.def,
            schema: createBashToolSchema(
              false,
              undefined,
              undefined,
              undefined,
              maxForegroundTimeoutSeconds,
            ),
          },
        }
      : tool,
  );
}

/** LocalBashToolDef의 관례: 명시적 백그라운드 명령에 timeout을 주지 않으면 실행 상한은 1시간이다. */
const BACKGROUND_DEFAULT_TIMEOUT_SECONDS = 3_600;

type ManagedToolHost = CoreToolHost & { readonly fsCache: InvocationFsController };

export function createComputeCoreTools(
  env: ComputeEnvironment,
  options: ComputeToolOptions = {},
): RuntimeTool[] {
  if (env.kind === 'none' || !env.fs) return [];
  const root = env.workspace.root;
  const host = createComputeToolHost(env, createReservedPathGuard(root, options.reservedPaths));
  const { fsCache } = host;
  const fileTools = createFileTools(env, host);
  if (!env.process) return fileTools;
  return [
    ...fileTools,
    createBashTool(env, invalidatingProcess(env.process, fsCache), options, fsCache),
    scopedTool(env, host, LocalGrepToolDef, (scopedHost, ctx, input, signal) =>
      new CoreGrepTool(root, scopedHost, { sortMode: 'name' }).execute(ctx, input, signal),
    ),
    scopedTool(env, host, LocalGlobToolDef, (scopedHost, ctx, input, signal) =>
      new CoreGlobTool(root, scopedHost).execute(ctx, input, signal),
    ),
  ];
}

function createFileTools(env: ComputeEnvironment, host: ManagedToolHost): RuntimeTool[] {
  const { root, home } = env.workspace;
  return [
    scopedTool(env, host, LocalReadToolDef, async (scopedHost, ctx, input, signal) =>
      new CoreReadTool(root, scopedHost).execute(
        ctx,
        { ...input, path: expandHomePath(input.path, home) },
        signal,
      ),
    ),
    scopedTool(env, host, LocalWriteToolDef, async (scopedHost, ctx, input, signal) =>
      new CoreWriteTool(root, scopedHost).execute(
        ctx,
        { ...input, path: expandHomePath(input.path, home) },
        signal,
      ),
    ),
    scopedTool(env, host, LocalEditToolDef, async (scopedHost, ctx, input, signal) =>
      new CoreEditTool(root, scopedHost).execute(
        ctx,
        { ...input, file_path: expandHomePath(input.file_path, home) },
        signal,
      ),
    ),
  ];
}

/** bash 명령은 작업 공간의 어떤 파일이든 고칠 수 있다: 실행 중에는 파일 캐시를 우회하고, 들어갈 때와 나올 때 모든 활성 범위를 비운다. */
function invalidatingProcess(
  computeProcess: ComputeProcess,
  fsCache: InvocationFsController,
): ComputeProcess {
  const spawnBackground = computeProcess.spawnBackground?.bind(computeProcess);
  return {
    exec: (command, opts) => fsCache.runProcessExecution(() => computeProcess.exec(command, opts)),
    ...(spawnBackground
      ? {
          spawnBackground: (command, opts) =>
            fsCache.runProcessExecution(() => spawnBackground(command, opts)),
        }
      : {}),
  };
}

/** Registered counter of a run_code child's bash full output; the registry owns its labels. */
const PTC_CHILD_BASH_FULL_OUTPUT_TOTAL = 'ptc_child_bash_full_output_total';

function createBashTool(
  env: ComputeEnvironment,
  computeProcess: ComputeProcess,
  options: ComputeToolOptions,
  fsCache: InvocationFsController,
): RuntimeTool {
  const { backgroundBash, maxForegroundTimeoutSeconds } = options;
  const background = createBackgroundAdapter(env, computeProcess, backgroundBash);
  const managedTimeoutSeconds = background?.runManagedForeground
    ? backgroundBash?.autoBackground?.timeoutSeconds
    : undefined;
  const invalidatingEnv: ComputeEnvironment = { ...env, process: computeProcess };
  const tool = new CoreBashTool<CoreBashContext>(env.workspace.root, {
    // PTC 하위 호출에만 전문을 모은다. 최상위 bash는 데스크톱처럼 미리보기만 받는다.
    createOperations: (ctx) =>
      createBashOperations(
        invalidatingEnv,
        isPtcChildContext(ctx) ? bashFullOutputCapture(ctx) : undefined,
      ),
    persistOutput: false,
    // compute에는 pi가 로컬에 남기는 전체 출력 파일이 없으므로, 모은 전문을 bash 도구에 넘겨 다시 이어 붙인다.
    readFullOutput: async (ctx) => readBashFullOutput(ctx),
    onChildFullOutput: (outcome) => {
      try {
        options.metrics?.counter(PTC_CHILD_BASH_FULL_OUTPUT_TOTAL, 1, { outcome });
      } catch {
        // Metrics must not change the tool outcome.
      }
    },
    ...(background ? { backgroundAdapter: background } : {}),
    ...(backgroundBash ? { backgroundCompletion: backgroundBash.completion } : {}),
    ...(maxForegroundTimeoutSeconds === undefined ? {} : { maxForegroundTimeoutSeconds }),
    ...(managedTimeoutSeconds === undefined
      ? {}
      : { maxManagedTimeoutSeconds: managedTimeoutSeconds }),
  });
  // 관리형 전면 실행이 없으면 명시적 백그라운드만 제공하며, schema에 자동 백그라운드 전환을 설명하지 않는다.
  const def = {
    ...LocalBashToolDef,
    schema: createBashToolSchema(
      Boolean(background),
      managedTimeoutSeconds !== undefined,
      backgroundBash?.timeoutSeconds,
      managedTimeoutSeconds,
      maxForegroundTimeoutSeconds,
    ),
  };
  if (!background) {
    return bashBuiltin(env, def, (ctx, input, signal) => tool.execute(ctx, input, signal), fsCache);
  }
  // 백그라운드 출력은 compute의 백그라운드 작업이 읽는다. host가 소비할 수 없다고 명시적으로 선언해도 ctx가 기준이다.
  return bashBuiltin(
    env,
    def,
    (ctx: CoreBashContext, input, signal) =>
      tool.execute(
        { ...ctx, canConsumeBackgroundBashOutput: ctx.canConsumeBackgroundBashOutput ?? true },
        input,
        signal,
      ),
    fsCache,
  );
}

/**
 * 명시적 백그라운드의 시간은 호스트가 준 백그라운드 시간(기본값이자 상한)을 쓰고 결과에는 실제 적용 값을 적는다. 호스트가 autoBackground를 주면
 * 관리형 전면 실행도 제공한다.
 */
function createBackgroundAdapter(
  env: ComputeEnvironment,
  computeProcess: ComputeProcess,
  backgroundBash: ComputeBackgroundBash | undefined,
): CoreBashAdapter<CoreBashContext> | undefined {
  const spawnBackground = computeProcess.spawnBackground?.bind(computeProcess);
  if (!env.capabilities.backgroundProcess || !spawnBackground) return undefined;
  const cwd = env.workspace.root;
  const limitSeconds = backgroundBash?.timeoutSeconds;
  const auto = backgroundBash?.autoBackground;
  return {
    ...(auto
      ? {
          runManagedForeground: createManagedForeground({
            root: cwd,
            spawn: spawnBackground,
            markDelivered: (taskId) => auto.markDelivered(taskId),
            ...(auto.onFallback ? { onFallback: (error) => auto.onFallback?.(error) } : {}),
            ...(auto.canFallback
              ? { canFallback: (error) => auto.canFallback?.(error) !== false }
              : {}),
          }),
        }
      : {}),
    startBackground: async (ctx, input, signal) => {
      const timeoutSeconds = backgroundTimeoutSeconds(input.timeout, limitSeconds);
      try {
        const handle = await spawnBackground(input.command, {
          cwd,
          timeoutMs: timeoutSeconds * 1000,
          turnId: ctx.turnId,
          ...(ctx.toolCallId ? { toolCallId: ctx.toolCallId } : {}),
          ...(signal ? { signal } : {}),
          executionMode: 'explicit_background',
          ...bashTaskDescription(input),
        });
        return {
          status: 'started',
          taskId: handle.id,
          ...(limitSeconds === undefined
            ? {}
            : { details: { timing: { commandTimeoutSeconds: timeoutSeconds } } }),
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return { status: 'failed', errorMessage };
      }
    },
  };
}

function backgroundTimeoutSeconds(
  requested: number | undefined,
  limitSeconds: number | undefined,
): number {
  if (limitSeconds === undefined) return requested ?? BACKGROUND_DEFAULT_TIMEOUT_SECONDS;
  return Math.min(requested ?? limitSeconds, limitSeconds);
}

/** 파일/검색 도구: 호출마다 독립 CoreToolFs 캐시 범위를 만들고, 끝나면 바로 없애며 `onInvocationEnd()`를 호출한다. */
function scopedTool<S extends TSchema, TCtx extends ToolExecutionContext>(
  env: ComputeEnvironment,
  baseHost: ManagedToolHost,
  def: ToolDefinition<S>,
  execute: (
    scopedHost: CoreToolHost,
    ...args: Parameters<ToolImpl<S, TCtx>['execute']>
  ) => ReturnType<ToolImpl<S, TCtx>['execute']>,
): RuntimeTool {
  return defineRuntimeTool<S, TCtx>({
    ...def,
    source: 'builtin',
    execute: async (...args) => {
      try {
        return await baseHost.fsCache.withScopedFs((scopedFs) =>
          execute({ fs: scopedFs, runRg: baseHost.runRg, homedir: baseHost.homedir }, ...args),
        );
      } finally {
        await env.onInvocationEnd();
      }
    },
  }) as RuntimeTool;
}

/** bash 도구: 실행 전 주기(관리형 전면 대기 포함) 동안 동시 파일 캐시를 끄고 무효화해, 실행 중 디스크 쓰기로 동시 읽기가 낡은 데이터를 받지 않게 한다. */
function bashBuiltin<S extends TSchema, TCtx extends ToolExecutionContext>(
  env: ComputeEnvironment,
  def: ToolDefinition<S>,
  execute: ToolImpl<S, TCtx>['execute'],
  fsCache: InvocationFsController,
): RuntimeTool {
  return defineRuntimeTool<S, TCtx>({
    ...def,
    source: 'builtin',
    execute: async (...args) => {
      try {
        return await fsCache.runProcessExecution(() => execute(...args));
      } finally {
        await env.onInvocationEnd();
      }
    },
  }) as RuntimeTool;
}
