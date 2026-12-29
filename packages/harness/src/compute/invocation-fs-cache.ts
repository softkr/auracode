/**
 * 도구 호출 단위의 파일 캐시와 복합 읽기 조정기(createComputeToolHost가 사용).
 *
 * 설계 요점:
 * - 호출별 독립 범위: 파일/검색 도구 호출마다 withScopedFs로 전용 CoreToolFs 캐시 범위를 받고,
 *   호출이 끝나면 바로 없앤다. 다른 장시간 동시 도구가 수명을 늘리지 않으며 동시 Promise.all 호출도 자연히 격리된다.
 * - 변경 즉시 무효화와 프로세스 실행 중 캐시 금지: 쓰기/디렉터리 생성 전후에 공유 epoch를 올리고 모든 활성 범위의 캐시를 비운다.
 *   bash(관리형 전면 대기와 하위 프로세스 실행 포함)는 실행 전 주기 동안 activeProcessExecutions > 0을 유지하며, 그동안 동시 파일 읽기는
 *   캐시를 완전히 우회해 샌드박스의 최신 상태를 직접 읽어, 긴 bash 실행 중 동시 읽기가 낡은 데이터를 받는 일을 막는다.
 * - 복합 HarnessReadFile 재사용: 하위가 readFileChunk를 제공하면 첫 읽기에서 1MiB 창으로 stat + 접두 바이트
 *   + eof를 한 번에 가져와 존재 검증, 4100B 바이너리/이미지 판별, ≤1MiB 파일 전체 읽기를 모두 충족한다.
 * - 심볼릭 링크와 보존 디렉터리: reservedPaths가 설정되면 검증하지 않은 경로는 먼저 lstat(필요하면 realpath + guard)으로
 *   보존 디렉터리를 가리키지 않음을 확인한 뒤 읽는다. 정상적인 일반 파일 링크로 확인되면 대상 읽기도 ReadFileResponse.stat을 재사용한다.
 */
import { Buffer } from 'node:buffer';

import type { CoreToolFileHandle, CoreToolFs, CoreToolStats } from '@mavis/agent-tools/core-tools';

import {
  computeFsError,
  MAX_WHOLE_FILE_BYTES,
  READ_CHUNK_BYTES,
  readWholeFile,
  requireComputeFs,
  wholeFileReadLimitError,
  type ReservedPathGuard,
} from './compute-paths.js';
import type { ComputeEnvironment, ComputeFileSystem, FileStat } from './contracts.js';

/** 첫 복합 읽기 창: 대부분의 소스 파일과 write-capture의 1MiB 이전 파일 스냅샷 상한을 포괄하면서, 알 수 없는 바이너리의 선읽기 대역폭을 제한한다. */
const PREFETCH_BYTES = 1024 * 1024;
/** > 1MiB로 알려진 파일의 머리 표본 창: 바이너리 판별과 이미지 헤더 감지(4100B)를 한 번에 충족하며 1MiB 블록 전체를 가져오지 않는다. */
const SNIFF_PREFETCH_BYTES = 64 * 1024;
/** 호출 한 번 동안 ≤8MiB의 전체 파일 내용만 캐시한다(edit replace_all의 이중 읽기 합치기를 포괄). */
const MAX_CACHED_WHOLE_BYTES = READ_CHUNK_BYTES;
/** 비디오 분기는 먼저 stat.size로 모델 능력과 크기 상한을 판정하며, access 단계에서 무턱대고 바이트를 선읽지 않는다. */
const VIDEO_EXT_RE = /\.(mp4|avi|mov|mkv)$/iu;

interface CachedContent {
  readonly prefix: Buffer;
  readonly eof: boolean;
}

interface PrefetchedSlice {
  readonly prefix: Buffer;
  readonly eof: boolean;
  readonly stat?: FileStat;
}

interface PathPair {
  readonly logical: string;
  readonly target: string;
}

interface SharedCacheCoordinator {
  readonly env: ComputeEnvironment;
  readonly guard: ReservedPathGuard;
  readonly activeScopes: Set<CacheState>;
  epoch: number;
  activeProcessExecutions: number;
}

interface CacheState {
  readonly shared: SharedCacheCoordinator;
  readonly env: ComputeEnvironment;
  readonly guard: ReservedPathGuard;
  enabled: boolean;
  epoch: number;
  readonly lstatByPath: Map<string, FileStat | null>;
  readonly followedStatByPath: Map<string, FileStat | null>;
  readonly realpathByPath: Map<string, string | null>;
  readonly contentByPath: Map<string, CachedContent>;
  readonly verifiedAllowedTargets: Set<string>;
  readonly existsConfirmed: Set<string>;
  readonly inFlightLstat: Map<string, Promise<FileStat | null>>;
  readonly inFlightFollowedStat: Map<string, Promise<FileStat | null>>;
  readonly inFlightRealpath: Map<string, Promise<string>>;
  readonly inFlightPrefetch: Map<string, Promise<PrefetchedSlice>>;
}

export interface InvocationFsController {
  withScopedFs<T>(fn: (scopedFs: CoreToolFs) => Promise<T>): Promise<T>;
  runProcessExecution<T>(fn: () => Promise<T>): Promise<T>;
  invalidate(): void;
}

export function createCachedComputeToolFs(
  env: ComputeEnvironment,
  guard: ReservedPathGuard,
): { readonly fs: CoreToolFs; readonly controller: InvocationFsController } {
  const shared: SharedCacheCoordinator = {
    env,
    guard,
    activeScopes: new Set(),
    epoch: 0,
    activeProcessExecutions: 0,
  };
  const disabled = createScopeState(shared, false);
  const controller: InvocationFsController = {
    async withScopedFs<T>(fn: (scopedFs: CoreToolFs) => Promise<T>): Promise<T> {
      const scope = createScopeState(shared, true);
      shared.activeScopes.add(scope);
      const scopedFs = buildCoreFs(() => syncScopeEpoch(scope));
      try {
        return await fn(scopedFs);
      } finally {
        scope.enabled = false;
        shared.activeScopes.delete(scope);
        clearScopeMaps(scope);
      }
    },
    async runProcessExecution<T>(fn: () => Promise<T>): Promise<T> {
      shared.activeProcessExecutions += 1;
      invalidateAllScopes(shared);
      try {
        return await fn();
      } finally {
        shared.activeProcessExecutions = Math.max(0, shared.activeProcessExecutions - 1);
        invalidateAllScopes(shared);
      }
    },
    invalidate() {
      invalidateAllScopes(shared);
    },
  };
  return { fs: buildCoreFs(() => syncScopeEpoch(disabled)), controller };
}

function syncScopeEpoch(state: CacheState): CacheState {
  state.epoch = state.shared.epoch;
  return state;
}

function createScopeState(shared: SharedCacheCoordinator, enabled: boolean): CacheState {
  return {
    shared,
    env: shared.env,
    guard: shared.guard,
    enabled,
    epoch: shared.epoch,
    lstatByPath: new Map(),
    followedStatByPath: new Map(),
    realpathByPath: new Map(),
    contentByPath: new Map(),
    verifiedAllowedTargets: new Set(),
    existsConfirmed: new Set(),
    inFlightLstat: new Map(),
    inFlightFollowedStat: new Map(),
    inFlightRealpath: new Map(),
    inFlightPrefetch: new Map(),
  };
}

function clearScopeMaps(state: CacheState): void {
  state.lstatByPath.clear();
  state.followedStatByPath.clear();
  state.realpathByPath.clear();
  state.contentByPath.clear();
  state.verifiedAllowedTargets.clear();
  state.existsConfirmed.clear();
  state.inFlightLstat.clear();
  state.inFlightFollowedStat.clear();
  state.inFlightRealpath.clear();
  state.inFlightPrefetch.clear();
}

function invalidateAllScopes(shared: SharedCacheCoordinator): void {
  shared.epoch += 1;
  for (const scope of shared.activeScopes) {
    scope.epoch = shared.epoch;
    clearScopeMaps(scope);
  }
}

function invalidateCache(state: CacheState): void {
  invalidateAllScopes(state.shared);
  state.epoch = state.shared.epoch;
}

function isActive(state: CacheState): boolean {
  return state.enabled && state.shared.activeProcessExecutions === 0;
}

function canWrite(state: CacheState, startEpoch: number): boolean {
  return isActive(state) && state.shared.epoch === startEpoch;
}

function allowedFs(state: CacheState, path: string): ComputeFileSystem {
  state.guard.assertAllowed(path);
  return requireComputeFs(state.env);
}

function buildCoreFs(current: () => CacheState): CoreToolFs {
  return {
    writesCreateParents: true,
    access: (path) => accessWithCache(current(), path),
    open: (path) => openWithCache(current(), path),
    readFile: (path) => readFileWithCache(current(), path),
    realpath: async (path) => {
      const state = current();
      return realpathWithCache(state, allowedFs(state, path), path);
    },
    stat: (path) => statWithCache(current(), path),
    writeFile: (path, data) => writeFileWithInvalidation(current(), path, data),
    mkdir: (path, options) => mkdirWithInvalidation(current(), path, options),
  };
}

async function writeFileWithInvalidation(
  state: CacheState,
  path: string,
  data: string | Uint8Array,
): Promise<void> {
  const fs = allowedFs(state, path);
  await guardWriteTargetIfNeeded(state, fs, path);
  const bytes = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
  invalidateCache(state);
  try {
    await fs.writeFile(path, bytes, { mkdirp: true });
  } finally {
    invalidateCache(state);
  }
}

async function guardWriteTargetIfNeeded(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<void> {
  if (!state.guard.hasReserved) return;
  if (isActive(state) && state.verifiedAllowedTargets.has(path)) return;
  const st = await lstatWithCache(state, fs, path);
  if (!st || st.type !== 'symlink') return;
  let real: string;
  try {
    real = await realpathWithCache(state, fs, path);
  } catch (error) {
    if (isMissingErrno(error)) {
      throw computeFsError(
        'EACCES',
        `cannot write through dangling symlink when reserved paths are configured: ${path}`,
      );
    }
    throw error;
  }
  state.guard.assertAllowed(real);
}

async function mkdirWithInvalidation(
  state: CacheState,
  path: string,
  options: { recursive: true },
): Promise<void> {
  const fs = allowedFs(state, path);
  invalidateCache(state);
  try {
    await fs.mkdir(path, options);
  } finally {
    invalidateCache(state);
  }
}

async function realpathWithCache(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<string> {
  if (!isActive(state)) {
    const real = await fs.realpath(path);
    state.guard.assertAllowed(real);
    return real;
  }
  if (state.realpathByPath.has(path)) {
    const cached = state.realpathByPath.get(path);
    if (cached === null || cached === undefined) throw missingError('realpath', path);
    return cached;
  }
  const inflight = state.inFlightRealpath.get(path);
  if (inflight) return inflight;
  const pending = fetchRealpath(state, fs, path);
  state.inFlightRealpath.set(path, pending);
  try {
    return await pending;
  } finally {
    if (state.inFlightRealpath.get(path) === pending) state.inFlightRealpath.delete(path);
  }
}

async function fetchRealpath(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<string> {
  const startEpoch = state.epoch;
  try {
    const real = await fs.realpath(path);
    state.guard.assertAllowed(real);
    if (canWrite(state, startEpoch)) {
      state.realpathByPath.set(path, real);
      state.realpathByPath.set(real, real);
      state.verifiedAllowedTargets.add(path);
      state.verifiedAllowedTargets.add(real);
    }
    return real;
  } catch (error) {
    if (isMissingErrno(error) && canWrite(state, startEpoch)) {
      state.realpathByPath.set(path, null);
      state.followedStatByPath.set(path, null);
    }
    throw error;
  }
}

async function lstatWithCache(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<FileStat | null> {
  if (!isActive(state)) return fs.stat(path);
  if (state.lstatByPath.has(path)) return state.lstatByPath.get(path) ?? null;
  const inflight = state.inFlightLstat.get(path);
  if (inflight) return inflight;
  const pending = fetchLstat(state, fs, path);
  state.inFlightLstat.set(path, pending);
  try {
    return await pending;
  } finally {
    if (state.inFlightLstat.get(path) === pending) state.inFlightLstat.delete(path);
  }
}

async function fetchLstat(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<FileStat | null> {
  const startEpoch = state.epoch;
  const stat = await fs.stat(path);
  if (canWrite(state, startEpoch)) {
    state.lstatByPath.set(path, stat);
    if (stat === null) {
      state.followedStatByPath.set(path, null);
    } else if (stat.type !== 'symlink') {
      state.followedStatByPath.set(path, stat);
      state.verifiedAllowedTargets.add(path);
    }
  }
  return stat;
}

/** reservedPaths가 비어 있지 않을 때 심볼릭 링크 대상이 보존 디렉터리 안에 들지 않도록 보장한다. 실제 대상 경로를 반환한다. */
async function ensureAllowedTarget(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<string> {
  if (!state.guard.hasReserved) return path;
  if (state.verifiedAllowedTargets.has(path)) {
    const mapped = state.realpathByPath.get(path);
    return typeof mapped === 'string' ? mapped : path;
  }
  if (state.followedStatByPath.has(path) && state.followedStatByPath.get(path) === null) {
    return path;
  }
  const st = await lstatWithCache(state, fs, path);
  if (!st || st.type !== 'symlink') return path;
  return realpathWithCache(state, fs, path);
}

async function ensureAllowedForSyscall(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
  syscall: 'access' | 'stat',
): Promise<string> {
  if (!state.guard.hasReserved) return path;
  try {
    return await ensureAllowedTarget(state, fs, path);
  } catch (error) {
    if (isMissingErrno(error)) throw missingError(syscall, path);
    throw error;
  }
}

async function prefetchChunk(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
  length: number,
): Promise<PrefetchedSlice> {
  const readFileChunk = fs.readFileChunk?.bind(fs);
  if (!readFileChunk) throw new Error('readFileChunk unavailable');
  const inflightKey = `${pair.target}:${length}`;
  const existing = state.inFlightPrefetch.get(inflightKey);
  if (existing) {
    const res = await existing;
    mirrorCacheAlias(state, pair);
    return res;
  }
  const pending = executePrefetch(state, readFileChunk, pair, length);
  state.inFlightPrefetch.set(inflightKey, pending);
  try {
    return await pending;
  } finally {
    if (state.inFlightPrefetch.get(inflightKey) === pending) {
      state.inFlightPrefetch.delete(inflightKey);
    }
  }
}

async function executePrefetch(
  state: CacheState,
  readFileChunk: NonNullable<ComputeFileSystem['readFileChunk']>,
  pair: PathPair,
  length: number,
): Promise<PrefetchedSlice> {
  const startEpoch = state.epoch;
  const chunk = await readFileChunk(pair.target, { range: { offset: 0, length } });
  const prefix = toBuffer(chunk.content);
  if (canWrite(state, startEpoch)) {
    storeContentEntry(state, pair, { prefix, eof: chunk.eof });
    if (chunk.stat) storeStatPair(state, pair, chunk.stat);
  }
  return { prefix, eof: chunk.eof, ...(chunk.stat ? { stat: chunk.stat } : {}) };
}

function storeContentEntry(state: CacheState, pair: PathPair, entry: CachedContent): void {
  state.contentByPath.set(pair.target, entry);
  state.contentByPath.set(pair.logical, entry);
  state.existsConfirmed.add(pair.target);
  state.existsConfirmed.add(pair.logical);
}

function storeStatPair(state: CacheState, pair: PathPair, targetStat: FileStat | null): void {
  state.followedStatByPath.set(pair.target, targetStat);
  state.followedStatByPath.set(pair.logical, remapStatPath(targetStat, pair.logical));
}

function remapStatPath(stat: FileStat | null, path: string): FileStat | null {
  if (!stat || stat.path === path) return stat;
  return { ...stat, path };
}

function mirrorCacheAlias(state: CacheState, pair: PathPair): void {
  if (pair.logical === pair.target) return;
  const content = state.contentByPath.get(pair.target);
  if (content) state.contentByPath.set(pair.logical, content);
  if (state.existsConfirmed.has(pair.target)) state.existsConfirmed.add(pair.logical);
  if (state.followedStatByPath.has(pair.target)) {
    const st = state.followedStatByPath.get(pair.target) ?? null;
    state.followedStatByPath.set(pair.logical, remapStatPath(st, pair.logical));
  }
}

async function resolveFollowedStat(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
): Promise<FileStat | null> {
  if (!isActive(state)) return statFollowingLinksDirect(fs, state.guard, pair.logical);
  if (state.followedStatByPath.has(pair.logical)) {
    return state.followedStatByPath.get(pair.logical) ?? null;
  }
  if (state.followedStatByPath.has(pair.target)) {
    const mapped = remapStatPath(state.followedStatByPath.get(pair.target) ?? null, pair.logical);
    state.followedStatByPath.set(pair.logical, mapped);
    return mapped;
  }
  const existing = state.inFlightFollowedStat.get(pair.logical);
  if (existing) return existing;
  const pending = computeFollowedStat(state, fs, pair);
  state.inFlightFollowedStat.set(pair.logical, pending);
  try {
    return await pending;
  } finally {
    if (state.inFlightFollowedStat.get(pair.logical) === pending) {
      state.inFlightFollowedStat.delete(pair.logical);
    }
  }
}

async function computeFollowedStat(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
): Promise<FileStat | null> {
  const startEpoch = state.epoch;
  if (pair.target !== pair.logical) {
    const resolved = await followLeafStat(state, fs, pair.target);
    if (canWrite(state, startEpoch)) storeStatPair(state, pair, resolved);
    return remapStatPath(resolved, pair.logical);
  }
  const st = await lstatWithCache(state, fs, pair.logical);
  if (!st || st.type !== 'symlink') return st;
  return followSymlinkTargetStat(state, fs, pair.logical, startEpoch);
}

async function followLeafStat(
  state: CacheState,
  fs: ComputeFileSystem,
  targetPath: string,
): Promise<FileStat | null> {
  const targetStat = await lstatWithCache(state, fs, targetPath);
  if (targetStat?.type !== 'symlink') return targetStat;
  const real = await realpathWithCache(state, fs, targetPath);
  return lstatWithCache(state, fs, real);
}

async function followSymlinkTargetStat(
  state: CacheState,
  fs: ComputeFileSystem,
  logicalPath: string,
  startEpoch: number,
): Promise<FileStat | null> {
  let real: string;
  try {
    real = await realpathWithCache(state, fs, logicalPath);
  } catch (error) {
    if (isMissingErrno(error)) {
      if (canWrite(state, startEpoch)) state.followedStatByPath.set(logicalPath, null);
      return null;
    }
    throw error;
  }
  const targetStat = await lstatWithCache(state, fs, real);
  if (canWrite(state, startEpoch)) {
    storeStatPair(state, { logical: logicalPath, target: real }, targetStat);
  }
  return remapStatPath(targetStat, logicalPath);
}

async function accessWithCache(state: CacheState, path: string): Promise<void> {
  const fs = allowedFs(state, path);
  if (!isActive(state)) {
    const st = await statFollowingLinksDirect(fs, state.guard, path);
    if (!st) throw missingError('access', path);
    return;
  }
  if (checkCachedAccess(state, path)) return;
  const target = await ensureAllowedForSyscall(state, fs, path, 'access');
  if (checkCachedAccess(state, path)) return;
  const pair: PathPair = { logical: path, target };
  if (await tryPrefetchForAccess(state, fs, pair)) return;
  const st = await resolveFollowedStat(state, fs, pair);
  if (!st) throw missingError('access', path);
}

function checkCachedAccess(state: CacheState, path: string): boolean {
  if (state.followedStatByPath.has(path)) {
    if (state.followedStatByPath.get(path) === null) throw missingError('access', path);
    return true;
  }
  return state.existsConfirmed.has(path);
}

async function tryPrefetchForAccess(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
): Promise<boolean> {
  if (!fs.readFileChunk || VIDEO_EXT_RE.test(pair.target)) return false;
  const startEpoch = state.epoch;
  try {
    await prefetchChunk(state, fs, pair, PREFETCH_BYTES);
    return true;
  } catch (error) {
    if (isMissingErrno(error)) {
      if (canWrite(state, startEpoch)) storeStatPair(state, pair, null);
      throw missingError('access', pair.logical);
    }
    if (!isNonRegularErrno(error)) throw error;
    return false;
  }
}

async function statWithCache(state: CacheState, path: string): Promise<CoreToolStats> {
  const fs = allowedFs(state, path);
  if (!isActive(state)) {
    const st = await statFollowingLinksDirect(fs, state.guard, path);
    if (!st) throw missingError('stat', path);
    return toStats(st);
  }
  const hit = readCachedStats(state, path);
  if (hit) return hit;
  const fromRealpath = await tryPrefetchKnownRealpathStat(state, fs, path);
  if (fromRealpath) return fromRealpath;
  const target = await ensureAllowedForSyscall(state, fs, path, 'stat');
  const afterGuard = readCachedStats(state, path);
  if (afterGuard) return afterGuard;
  const st = await resolveFollowedStat(state, fs, { logical: path, target });
  if (!st) throw missingError('stat', path);
  return toStats(st);
}

function readCachedStats(state: CacheState, path: string): CoreToolStats | undefined {
  if (!state.followedStatByPath.has(path)) return undefined;
  const cached = state.followedStatByPath.get(path);
  if (!cached) throw missingError('stat', path);
  return toStats(cached);
}

async function tryPrefetchKnownRealpathStat(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
): Promise<CoreToolStats | undefined> {
  const knownReal = state.realpathByPath.get(path);
  if (
    typeof knownReal !== 'string' ||
    !fs.readFileChunk ||
    path === state.env.workspace.root ||
    VIDEO_EXT_RE.test(knownReal)
  ) {
    return undefined;
  }
  const pair: PathPair = { logical: path, target: knownReal };
  const startEpoch = state.epoch;
  try {
    const prefetched = await prefetchChunk(state, fs, pair, PREFETCH_BYTES);
    return prefetched.stat ? toStats(prefetched.stat) : undefined;
  } catch (error) {
    if (isMissingErrno(error)) {
      if (canWrite(state, startEpoch)) storeStatPair(state, pair, null);
      throw missingError('stat', path);
    }
    if (!isNonRegularErrno(error)) throw error;
    return undefined;
  }
}

async function openWithCache(state: CacheState, path: string): Promise<CoreToolFileHandle> {
  const fs = allowedFs(state, path);
  return {
    read: (buffer, offset, length, position) =>
      readHandleRange(state, fs, path, { buffer, offset, length, position }),
    close: () => Promise.resolve(),
  };
}

interface HandleReadRequest {
  readonly buffer: Buffer;
  readonly offset: number;
  readonly length: number;
  readonly position: number;
}

async function readHandleRange(
  state: CacheState,
  fs: ComputeFileSystem,
  path: string,
  req: HandleReadRequest,
): Promise<{ bytesRead: number }> {
  if (!isActive(state)) return readDirectRange(fs, path, req);
  const target = await ensureAllowedTarget(state, fs, path);
  const pair: PathPair = { logical: path, target };
  const knownStat = lookupKnownStat(state, pair);
  assertReadableStat(knownStat, path);

  const cached = state.contentByPath.get(path) ?? state.contentByPath.get(target);
  if (
    cached &&
    (isCachedWholeComplete(cached, knownStat) ||
      req.position + req.length <= cached.prefix.byteLength)
  ) {
    return copyFromPrefix(cached.prefix, req);
  }
  if (req.position === 0 && !cached && req.length <= PREFETCH_BYTES) {
    return prefetchAndCopyZeroRange(state, fs, pair, req);
  }
  return readDirectRange(fs, target, req);
}

async function readDirectRange(
  fs: ComputeFileSystem,
  targetPath: string,
  req: HandleReadRequest,
): Promise<{ bytesRead: number }> {
  const chunk = await fs.readFile(targetPath, {
    range: { offset: req.position, length: req.length },
  });
  const bytes = toBuffer(chunk);
  return { bytesRead: bytes.copy(req.buffer, req.offset, 0, req.length) };
}

function copyFromPrefix(prefix: Buffer, req: HandleReadRequest): { bytesRead: number } {
  if (req.position >= prefix.byteLength) return { bytesRead: 0 };
  const end = Math.min(req.position + req.length, prefix.byteLength);
  return { bytesRead: prefix.copy(req.buffer, req.offset, req.position, end) };
}

async function prefetchAndCopyZeroRange(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
  req: HandleReadRequest,
): Promise<{ bytesRead: number }> {
  const startEpoch = state.epoch;
  const knownStat = lookupKnownStat(state, pair);
  if (knownStat && knownStat.type === 'file' && knownStat.size === 0) {
    if (canWrite(state, startEpoch)) {
      storeContentEntry(state, pair, { prefix: Buffer.alloc(0), eof: true });
    }
    return { bytesRead: 0 };
  }
  const fetchLen = computePrefetchLength(knownStat, req.length);
  if (fs.readFileChunk) {
    const prefetched = await prefetchChunk(state, fs, pair, fetchLen);
    return copyFromPrefix(prefetched.prefix, req);
  }
  const raw = await fs.readFile(pair.target, { range: { offset: 0, length: fetchLen } });
  const prefix = toBuffer(raw);
  const eof =
    prefix.byteLength < fetchLen || Boolean(knownStat && prefix.byteLength >= knownStat.size);
  if (canWrite(state, startEpoch)) storeContentEntry(state, pair, { prefix, eof });
  return copyFromPrefix(prefix, req);
}

function computePrefetchLength(knownStat: FileStat | null | undefined, requested: number): number {
  if (!knownStat || knownStat.size <= PREFETCH_BYTES) return PREFETCH_BYTES;
  return Math.max(requested, SNIFF_PREFETCH_BYTES);
}

async function readFileWithCache(state: CacheState, path: string): Promise<Buffer> {
  const fs = allowedFs(state, path);
  if (!isActive(state)) {
    const target = state.guard.hasReserved ? await ensureAllowedTarget(state, fs, path) : path;
    return readWholeFile(fs, target);
  }
  const target = await ensureAllowedTarget(state, fs, path);
  const pair: PathPair = { logical: path, target };
  const knownStat = lookupKnownStat(state, pair);
  assertReadableWholeStat(knownStat, path);
  if (knownStat && knownStat.type === 'file' && knownStat.size === 0) return Buffer.alloc(0);

  const cached = state.contentByPath.get(path) ?? state.contentByPath.get(target);
  if (cached && isCachedWholeComplete(cached, knownStat)) {
    if (cached.prefix.byteLength >= MAX_WHOLE_FILE_BYTES) throw wholeFileReadLimitError(path);
    return toBuffer(cached.prefix);
  }
  return streamRemainingWholeFile(state, fs, pair, cached);
}

function isCachedWholeComplete(
  cached: CachedContent,
  knownStat: FileStat | null | undefined,
): boolean {
  if (!cached.eof) return false;
  if (knownStat && cached.prefix.byteLength < knownStat.size) return false;
  return true;
}

async function streamRemainingWholeFile(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
  cached: CachedContent | undefined,
): Promise<Buffer> {
  const startEpoch = state.epoch;
  const chunks: Uint8Array[] = cached ? [cached.prefix] : [];
  let offset = cached ? cached.prefix.byteLength : 0;
  for (;;) {
    const step = await readNextWholeChunk(state, fs, pair, { offset, startEpoch });
    chunks.push(step.content);
    offset += step.content.byteLength;
    if (offset >= MAX_WHOLE_FILE_BYTES) throw wholeFileReadLimitError(pair.logical);
    if (step.done) {
      const full = concatChunks(chunks);
      cacheWholeIfBounded(state, pair, full, startEpoch);
      return full;
    }
  }
}

async function readNextWholeChunk(
  state: CacheState,
  fs: ComputeFileSystem,
  pair: PathPair,
  ctx: { readonly offset: number; readonly startEpoch: number },
): Promise<{ readonly content: Uint8Array; readonly done: boolean; readonly hasStat: boolean }> {
  if (fs.readFileChunk) {
    const chunk = await fs.readFileChunk(pair.target, {
      range: { offset: ctx.offset, length: READ_CHUNK_BYTES },
    });
    if (chunk.stat && canWrite(state, ctx.startEpoch)) storeStatPair(state, pair, chunk.stat);
    if (chunk.stat && chunk.stat.size >= MAX_WHOLE_FILE_BYTES) {
      throw wholeFileReadLimitError(pair.logical);
    }
    const done = chunk.eof || chunk.content.byteLength === 0;
    return { content: chunk.content, done, hasStat: chunk.stat !== undefined };
  }
  const knownStat = lookupKnownStat(state, pair);
  const chunk = await fs.readFile(pair.target, {
    range: { offset: ctx.offset, length: READ_CHUNK_BYTES },
  });
  const nextOffset = ctx.offset + chunk.byteLength;
  const done =
    chunk.byteLength < READ_CHUNK_BYTES || Boolean(knownStat && nextOffset >= knownStat.size);
  return { content: chunk, done, hasStat: true };
}

function cacheWholeIfBounded(
  state: CacheState,
  pair: PathPair,
  full: Buffer,
  startEpoch: number,
): void {
  if (!canWrite(state, startEpoch)) return;
  state.existsConfirmed.add(pair.target);
  state.existsConfirmed.add(pair.logical);
  if (full.byteLength > MAX_CACHED_WHOLE_BYTES) return;
  storeContentEntry(state, pair, { prefix: full, eof: true });
}

function lookupKnownStat(state: CacheState, pair: PathPair): FileStat | null | undefined {
  if (state.followedStatByPath.has(pair.logical)) return state.followedStatByPath.get(pair.logical);
  return state.followedStatByPath.get(pair.target);
}

function assertReadableStat(stat: FileStat | null | undefined, path: string): void {
  if (stat === null) throw missingError('open', path);
  if (stat?.type === 'dir') throw directoryReadError();
}

function assertReadableWholeStat(stat: FileStat | null | undefined, path: string): void {
  assertReadableStat(stat, path);
  if (stat && stat.size >= MAX_WHOLE_FILE_BYTES) throw wholeFileReadLimitError(path);
}

async function statFollowingLinksDirect(
  fs: ComputeFileSystem,
  guard: ReservedPathGuard,
  path: string,
): Promise<FileStat | null> {
  const stat = await fs.stat(path);
  if (stat?.type !== 'symlink') return stat;
  try {
    const real = await fs.realpath(path);
    guard.assertAllowed(real);
    return await fs.stat(real);
  } catch (error) {
    if (isMissingErrno(error)) return null;
    throw error;
  }
}

function toStats(stat: FileStat): CoreToolStats {
  return {
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    isFile: () => stat.type === 'file',
    isDirectory: () => stat.type === 'dir',
    isFIFO: () => false,
    isSocket: () => false,
    isBlockDevice: () => false,
  };
}

function toBuffer(bytes: Uint8Array): Buffer {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function concatChunks(chunks: readonly Uint8Array[]): Buffer {
  const single = chunks.length === 1 ? chunks[0] : undefined;
  if (single) return toBuffer(single);
  return Buffer.concat(chunks);
}

function missingError(syscall: 'access' | 'stat' | 'open' | 'realpath', path: string): Error {
  return computeFsError('ENOENT', `no such file or directory, ${syscall} '${path}'`);
}

function directoryReadError(): Error {
  return computeFsError('EISDIR', 'illegal operation on a directory, read');
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === code;
}

function isMissingErrno(error: unknown): boolean {
  return isErrno(error, 'ENOENT') || isErrno(error, 'ENOTDIR');
}

function isNonRegularErrno(error: unknown): boolean {
  return isErrno(error, 'EPRECONDITION') || isErrno(error, 'EISDIR');
}
