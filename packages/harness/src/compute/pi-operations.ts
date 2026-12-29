/**
 * compute 위의 pi BashOperations: core bash 도구(@mavis/agent-tools/core-tools)가 compute
 * 안에서 명령을 실행할 때 사용한다.
 *
 * - bash는 pi가 넘긴 env(harness 호스트의 shell 환경)를 무시하고 cwd / timeout / signal만 그대로 전달한다.
 * - process가 없으면 호출 시점에 오류를 낸다(생성 시점이 아님).
 * - 백그라운드 프로세스에서 이미 끝난 명령은 createReplayBashOperations로 재생하며, 잘림 안내, 시간 초과, 종료 코드는 exec와 같은 프로토콜로
 *   pi에 넘겨 결과 형식이 exec와 같다.
 */
import { Buffer } from 'node:buffer';

import type { BashOperations } from '@earendil-works/pi-coding-agent/tools';

import { requireComputeProcess } from './compute-paths.js';
import type { ComputeEnvironment } from './contracts.js';
import type { BashFullOutputCapture } from './full-output.js';

/** compute가 스스로 출력을 잘랐을 때 덧붙이는 설명. 관리형 전면 실행과 전문 출구가 같은 문장을 쓴다. */
export const OUTPUT_TRUNCATED_NOTICE =
  '\n[output truncated: the command exceeded the compute output limit]\n';

type BashExecOptions = Parameters<BashOperations['exec']>[2];

/** 끝난 명령 하나의 결과. */
export interface FinishedBashRun {
  /** stdout과 stderr를 합친 출력. */
  readonly output: string;
  /** 시간 초과되었거나 종료당하면 null. */
  readonly exitCode: number | null;
  readonly timedOut: boolean;
  /** 출력이 상한을 넘어 잘렸다. */
  readonly outputTruncated: boolean;
}

/**
 * `capture`는 PTC 하위 호출에만 준다: pi가 받는 chunk를 도착 순서대로 모두 모으고
 * 잘림 설명도 더하므로, 모은 텍스트가 바로 pi가 누적할 전문이며 stdout과 stderr를
 * 나중에 이어 붙인 것이 아니다.
 */
export function createBashOperations(
  env: ComputeEnvironment,
  capture?: BashFullOutputCapture,
): BashOperations {
  return {
    separatesOutputStreams: env.capabilities.separatesOutputStreams,
    exec: async (command, cwd, options) => {
      const timeoutSeconds = commandTimeoutSeconds(options);
      const result = await requireComputeProcess(env).exec(command, {
        cwd,
        ...(timeoutSeconds > 0 ? { timeoutMs: timeoutSeconds * 1000 } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
        onData: (chunk, stream) => {
          capture?.chunks.push(chunk);
          options.onData(Buffer.from(chunk), stream);
        },
      });
      if (capture) capture.outputTruncated = result.outputTruncated;
      return settle(result, options, capture);
    },
  };
}

/** `run` 재생: 출력을 pi에 한 번에 넘기고 어떤 명령도 더 실행하지 않는다. */
export function createReplayBashOperations(run: FinishedBashRun): BashOperations {
  return {
    separatesOutputStreams: false,
    exec: async (_command, _cwd, options) => {
      if (run.output) options.onData(Buffer.from(run.output), 'stdout');
      return settle(run, options);
    },
  };
}

/** pi 사용자 정의 operations의 관례: 취소는 `aborted`, 시간 초과는 `timeout:<초>`를 던지고, 아니면 종료 코드를 반환한다. */
function settle(
  result: Pick<FinishedBashRun, 'exitCode' | 'timedOut' | 'outputTruncated'>,
  options: BashExecOptions,
  capture?: BashFullOutputCapture,
): { exitCode: number | null } {
  if (result.outputTruncated) {
    const notice = Buffer.from(OUTPUT_TRUNCATED_NOTICE);
    // The capture must carry the notice too: a rebuilt full output replaces the
    // text pi previewed, and compute's own truncation stays reported either way.
    capture?.chunks.push(notice);
    options.onData(notice, 'stderr');
  }
  if (options.signal?.aborted) throw new Error('aborted');
  if (result.timedOut) throw new Error(`timeout:${String(commandTimeoutSeconds(options) || '')}`);
  return { exitCode: result.exitCode };
}

function commandTimeoutSeconds(options: BashExecOptions): number {
  return options.timeout !== undefined && options.timeout > 0 ? options.timeout : 0;
}
