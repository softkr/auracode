import { realpath } from 'node:fs/promises';
import { join, resolve as resolvePath } from 'node:path';
import {
  GLOBAL_SCOPE_KEY,
  type MemoryStateRepository,
  type MemorySummaryEditor,
  type ScopeKey,
  type ScopeMutationCoordinator,
} from '../contracts.js';

export class MemoryScopeMutationCoordinator implements ScopeMutationCoordinator {
  private readonly locks = new Map<ScopeKey, Promise<void>>();
  private wakeSink: (() => void) | undefined;

  async withScopeMutation<T>(
    scopeKey: ScopeKey,
    operation: () => Promise<T>,
    options?: { readonly requestWakeOnComplete?: boolean },
  ): Promise<T> {
    while (this.locks.has(scopeKey)) {
      await this.locks.get(scopeKey);
    }

    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(scopeKey, barrier);

    try {
      const result = await operation();
      if (options?.requestWakeOnComplete && this.wakeSink) {
        this.wakeSink();
      }
      return result;
    } finally {
      this.locks.delete(scopeKey);
      release();
    }
  }

  bindWakeSink(wake: () => void): void {
    this.wakeSink = wake;
  }
}

/** 요약 직접 수정은 정리 발행, Reset과 상호 배제 구역을 공유한다. 이전 기준선을 남겨 다음 정리가 직접 수정을 식별하게 한다. */
export class MemorySummaryEditorImpl implements MemorySummaryEditor {
  constructor(
    private readonly deps: {
      dataDir: string;
      repository: MemoryStateRepository;
      scopeMutation: ScopeMutationCoordinator;
    },
  ) {}

  async withFileEdit<T>(path: string, edit: () => Promise<T>): Promise<T> {
    const summaryPath = join(
      this.deps.dataDir,
      'memories',
      'scopes',
      GLOBAL_SCOPE_KEY,
      'memory_summary.md',
    );
    const [target, summary] = await Promise.all([canonicalPath(path), canonicalPath(summaryPath)]);
    if (target !== summary) return edit();
    return this.deps.scopeMutation.withScopeMutation(GLOBAL_SCOPE_KEY, async () => {
      // 진행 중인 정리를 먼저 무효화한다. 파일 쓰기에 실패해도 정리를 한 번 더 할 뿐이며, 이미 성공한 직접 수정을 덮어쓰지 않는다.
      await this.deps.repository.markGovernanceChange(GLOBAL_SCOPE_KEY);
      return edit();
    });
  }
}

async function canonicalPath(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return resolvePath(path);
  }
}
