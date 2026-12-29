import type { MemoryFileStore, ScopeKey } from '../../contracts.js';

/** 발행 전의 정식 산출물. 데이터베이스 제출에 실패하면 이것으로 롤백한다. */
export interface PublishedArtifacts {
  readonly index: string | undefined;
  readonly summary: string | undefined;
}

export async function readPublishedArtifacts(
  fileStore: MemoryFileStore,
  scopeKey: ScopeKey,
): Promise<PublishedArtifacts> {
  return {
    index: await fileStore.readMemoryIndex(scopeKey),
    summary: await fileStore.readMemorySummary(scopeKey),
  };
}

export async function restoreArtifacts(
  fileStore: MemoryFileStore,
  scopeKey: ScopeKey,
  prior: PublishedArtifacts,
): Promise<void> {
  if (prior.index !== undefined) await fileStore.writeMemoryIndex(scopeKey, prior.index);
  if (prior.summary !== undefined) {
    await fileStore.writeMemorySummary(scopeKey, prior.summary);
  }
}
