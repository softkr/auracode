/**
 * compute 경로와 파일 읽기의 공통 로직: 경로 해석, reserved 디렉터리 가드, errno가 있는 오류,
 * 8MB 단위로 나눈 파일 전체 읽기. workspace 울타리는 치지 않는다: 범위를 벗어난 경로는 compute 구현이 거부한다
 * (cloud-sandbox는 AS가 COMPUTE_PATH_REJECTED를 반환한다).
 */
import { Buffer } from 'node:buffer';
import { posix } from 'node:path';

import type { ComputeEnvironment, ComputeFileSystem, ComputeProcess } from './contracts.js';

/** 단일 readFile 상한. cloud-sandbox 파일 RPC와 같다. */
export const READ_CHUNK_BYTES = 8 * 1024 * 1024;
/** 파일 전체 읽기 상한. 더 큰 파일은 모델이 bash의 head / sed로 나눠 보게 한다. */
export const MAX_WHOLE_FILE_BYTES = 32 * 1024 * 1024;

/** 상대 경로는 `root` 기준이며, 결과는 정규화한 POSIX 절대 경로다. */
function resolveComputePath(root: string, input: string): string {
  return posix.resolve(root, input);
}

/** errno 형식의 `code`를 가진 오류. pi의 mutation queue는 ENOENT / ENOTDIR로 누락 경로를 식별한다. */
export function computeFsError(code: 'ENOENT' | 'EACCES' | 'EISDIR', message: string): Error {
  return Object.assign(new Error(`${code}: ${message}`), { code });
}

export function wholeFileReadLimitError(path: string): Error {
  return new Error(
    `${path} exceeds the ${MAX_WHOLE_FILE_BYTES / 1024 / 1024} MiB read limit; use bash (head, tail, sed -n) to inspect it in parts`,
  );
}

export interface ReservedPathGuard {
  /** 보존 디렉터리가 하나 이상 설정되었는지 여부. */
  readonly hasReserved: boolean;
  /** 정규화한 절대 경로로 해석한 보존 디렉터리 목록. */
  readonly reservedDirs: readonly string[];
  isReserved(absolutePath: string): boolean;
  /** 경로가 reserved 디렉터리(디렉터리 자체 포함) 안이면 EACCES를 던진다. */
  assertAllowed(absolutePath: string): void;
}

/** `reservedDirs`는 `root` 기준 상대 경로이며, agent 도구에는 보이지 않고 쓸 수 없다. */
export function createReservedPathGuard(
  root: string,
  reservedDirs: readonly string[] = [],
): ReservedPathGuard {
  const reserved = reservedDirs
    .filter((dir) => dir.trim() !== '')
    .map((dir) => resolveComputePath(root, dir))
    .filter((dir) => dir !== posix.resolve(root));
  const isReserved = (absolutePath: string): boolean => {
    const normalized = posix.resolve(absolutePath);
    return reserved.some((dir) => normalized === dir || normalized.startsWith(`${dir}/`));
  };
  return {
    hasReserved: reserved.length > 0,
    reservedDirs: reserved,
    isReserved,
    assertAllowed(absolutePath) {
      if (isReserved(absolutePath)) {
        throw computeFsError('EACCES', `path is reserved by the harness: ${absolutePath}`);
      }
    },
  };
}

export function requireComputeFs(env: ComputeEnvironment): ComputeFileSystem {
  if (!env.fs) throw new Error(`compute '${env.kind}' has no file system`);
  return env.fs;
}

export function requireComputeProcess(env: ComputeEnvironment): ComputeProcess {
  if (!env.process) throw new Error(`compute '${env.kind}' has no process support`);
  return env.process;
}

/** 8MB 단위로 짧은 블록이 나올 때까지 읽는다. 32MiB를 넘으면 오류다. */
export async function readWholeFile(fs: ComputeFileSystem, path: string): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  for (;;) {
    const chunk = await fs.readFile(path, { range: { offset, length: READ_CHUNK_BYTES } });
    chunks.push(chunk);
    offset += chunk.byteLength;
    if (chunk.byteLength < READ_CHUNK_BYTES) return Buffer.concat(chunks);
    if (offset >= MAX_WHOLE_FILE_BYTES) {
      throw new Error(
        `${path} exceeds the ${MAX_WHOLE_FILE_BYTES / 1024 / 1024} MiB read limit; use bash (head, tail, sed -n) to inspect it in parts`,
      );
    }
  }
}
