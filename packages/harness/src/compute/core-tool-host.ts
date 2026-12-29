/**
 * ComputeEnvironment → CoreToolHost: 데스크톱 core 도구(@mavis/agent-tools/core-tools)의 IO 포트를
 * compute에 연결하며, 도구 로직은 데스크톱과 하나를 함께 쓴다.
 *
 * - fs: 모든 메서드 진입점에서 먼저 reserved 가드(EACCES)를 거친다. FileStat은 FIFO / socket / 블록 장치를 표현할 수 없어
 *   이 세 판정은 항상 false다. symlink는 먼저 realpath한 뒤 reserved 가드를 검증하고 링크를 따라간다. 도구 호출 한 번 동안
 *   invocation-fs-cache를 재사용해 중복 stat / realpath / read를 합치며, 하위가 readFileChunk를 지원하면 왕복 한 번에
 *   stat + 내용 접두 부분을 함께 가져온다.
 * - rg: argv는 process.exec를 거쳐 compute 안에서 실행하며 옵션 의미는 데스크톱 runRg(stdoutLineRegex /
 *   maxStdoutLines / maxStdoutBytes)에 맞춘다. 비스트리밍 compute에서 줄 정규식이 있는 검색은 샌드박스 안에서 스트리밍으로 잘라 rg를 일찍 멈춘다.
 *   compute가 출력을 자르면 잘린 마지막 줄은 버린다. reserved 디렉터리에 있는 결과 줄은 걸러낸다.
 * - homedir = workspace.home. home이 없으면 core가 `~` 경로를 거부한다.
 */
import { Buffer } from 'node:buffer';
import { posix } from 'node:path';

import type {
  CoreRgOptions,
  CoreRgResult,
  CoreRgRunner,
  CoreToolHost,
} from '@mavis/agent-tools/core-tools';

import { requireComputeProcess, type ReservedPathGuard } from './compute-paths.js';
import type { ComputeEnvironment, ExecResult } from './contracts.js';
import { createCachedComputeToolFs, type InvocationFsController } from './invocation-fs-cache.js';
import {
  normalizeRgMatchLine,
  RG_STREAM_CFG_ENV,
  RG_TIMEOUT_MS,
  rgCommand,
  statelessRegex,
  streamingRgCommand,
  type RgStreamFilterConfig,
} from './rg-command.js';

/** 데스크톱 runRg의 stdout 안전 상한과 같다. */
const MAX_RG_STDOUT_BYTES = 8 * 1024 * 1024;

interface RgHostTarget {
  readonly env: ComputeEnvironment;
  readonly guard: ReservedPathGuard;
}

interface PreparedRgInvocation {
  readonly command: string;
  readonly env?: Record<string, string>;
}

export function createComputeToolHost(
  env: ComputeEnvironment,
  guard: ReservedPathGuard,
): CoreToolHost & { readonly fsCache: InvocationFsController } {
  const { fs, controller } = createCachedComputeToolFs(env, guard);
  return {
    fs,
    runRg: createComputeRgRunner({ env, guard }),
    homedir: () => env.workspace.home,
    fsCache: controller,
  };
}

function createComputeRgRunner(target: RgHostTarget): CoreRgRunner {
  return async (args, cwd, opts = {}): Promise<CoreRgResult> => {
    const result = await execRg(target, args, cwd, opts);
    const pathOf = rgLinePath(args);
    const lines = completeLines(result).filter(
      (line) => !target.guard.isReserved(posix.resolve(cwd, pathOf(line))),
    );
    const collected = collectRgStdout(lines, opts);
    return {
      exitCode: result.exitCode,
      stdout: collected.stdout,
      stderr: result.stderr,
      timedOut: result.timedOut,
      stdoutTruncated: result.outputTruncated || collected.truncated,
    };
  };
}

function reservedNegativeGlobArgs(cwd: string, reservedDirs: readonly string[]): string[] {
  const resolvedCwd = posix.resolve(cwd);
  const out: string[] = [];
  for (const dir of reservedDirs) {
    const rel = posix.relative(resolvedCwd, dir);
    if (rel && !rel.startsWith('..') && !posix.isAbsolute(rel)) {
      out.push(`--iglob=!/${rel}`, `--iglob=!/${rel}/**`);
    }
  }
  return out;
}

function withReservedExcludes(
  args: readonly string[],
  extraExcludes: readonly string[],
): readonly string[] {
  if (extraExcludes.length === 0) return args;
  const end = args.indexOf('--');
  if (end < 0) return [...args, ...extraExcludes];
  return [...args.slice(0, end), ...extraExcludes, ...args.slice(end)];
}

function prepareRgInvocation(
  target: RgHostTarget,
  args: readonly string[],
  cwd: string,
  opts: CoreRgOptions,
): PreparedRgInvocation {
  if (target.env.capabilities.streamingOutput || !opts.stdoutLineRegex) {
    return { command: rgCommand(args) };
  }
  const effectiveArgs = withReservedExcludes(
    args,
    reservedNegativeGlobArgs(cwd, target.guard.reservedDirs),
  );
  const cfg: RgStreamFilterConfig = {
    args: effectiveArgs,
    reSrc: opts.stdoutLineRegex.source,
    reFlags: opts.stdoutLineRegex.flags,
    maxLines: opts.maxStdoutLines ?? null,
    maxBytes: opts.maxStdoutBytes ?? MAX_RG_STDOUT_BYTES,
  };
  return {
    command: streamingRgCommand(effectiveArgs),
    env: { [RG_STREAM_CFG_ENV]: JSON.stringify(cfg) },
  };
}

/** 취소는 일괄 `Operation aborted`로 알리며 데스크톱 runRg와 같다. */
async function execRg(
  target: RgHostTarget,
  args: readonly string[],
  cwd: string,
  opts: CoreRgOptions,
): Promise<ExecResult> {
  const { signal } = opts;
  if (signal?.aborted) throw new Error('Operation aborted');
  const prepared = prepareRgInvocation(target, args, cwd, opts);
  let result: ExecResult;
  try {
    result = await requireComputeProcess(target.env).exec(prepared.command, {
      cwd,
      timeoutMs: opts.timeoutMs ?? RG_TIMEOUT_MS,
      ...(prepared.env ? { env: prepared.env } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw new Error('Operation aborted');
    throw error;
  }
  if (signal?.aborted) throw new Error('Operation aborted');
  return result;
}

function rgOptionFlags(args: readonly string[]): readonly string[] {
  const end = args.indexOf('--');
  return end < 0 ? args : args.slice(0, end);
}

/**
 * 결과 줄의 경로: `--null`은 NUL 앞(content 모드), `--count-matches`는 마지막 `:`
 * 앞, 그 밖에는 줄 전체가 경로다. `--` 앞의 옵션만 보며, pattern 자체가 옵션처럼 생겼을 수 있다.
 */
function rgLinePath(args: readonly string[]): (line: string) => string {
  const flags = rgOptionFlags(args);
  if (flags.includes('--null')) return (line) => line.slice(0, Math.max(0, line.indexOf('\0')));
  if (flags.includes('--count-matches')) {
    return (line) => line.slice(0, Math.max(0, line.lastIndexOf(':')));
  }
  return (line) => line;
}

/** compute가 자를 때 마지막 줄이 끊길 수 있으므로 마지막 줄바꿈까지 버린다. */
function completeLines(result: ExecResult): string[] {
  const stdout = result.outputTruncated
    ? result.stdout.slice(0, result.stdout.lastIndexOf('\n') + 1)
    : result.stdout;
  const lines = stdout.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/** 데스크톱 runRg의 줄 선별과 상한: regex는 `\r`을 없애고 `\`를 `/`로 바꾼 줄에 적용한다. 줄 수 상한은 regex가 있을 때만 적용한다. */
function collectRgStdout(
  lines: readonly string[],
  opts: CoreRgOptions,
): { readonly stdout: string; readonly truncated: boolean } {
  const regex = opts.stdoutLineRegex ? statelessRegex(opts.stdoutLineRegex) : undefined;
  const matched = regex ? lines.filter((line) => regex.test(normalizeRgMatchLine(line))) : lines;
  const maxLines = opts.maxStdoutLines;
  const lineLimited = regex !== undefined && maxLines !== undefined && matched.length >= maxLines;
  const selected = lineLimited ? matched.slice(0, maxLines) : matched;
  const cap = opts.maxStdoutBytes ?? MAX_RG_STDOUT_BYTES;
  let bytes = 0;
  const kept: string[] = [];
  for (const line of selected) {
    bytes += Buffer.byteLength(line, 'utf8') + 1;
    if (bytes > cap) return { stdout: joinLines(kept), truncated: true };
    kept.push(line);
  }
  return { stdout: joinLines(kept), truncated: lineLimited };
}

function joinLines(lines: readonly string[]): string {
  return lines.map((line) => `${line}\n`).join('');
}
