import { PluginSystemError } from './errors.js';
import type { PluginSnapshot } from './plugin/runtime/snapshot-builder.js';

export interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

export async function runAfter<T>(prior: Promise<void>, operation: () => Promise<T>): Promise<T> {
  await prior;
  return operation();
}

export function assertPluginSystemPublicationAttached(attached: boolean): void {
  if (!attached) {
    throw new PluginSystemError('NOT_ATTACHED', 'PluginSystem publication port is not attached');
  }
}

export async function ignoreFailure(promise: Promise<unknown> | undefined): Promise<void> {
  try {
    await promise;
  } catch {
    // Queue and shutdown cleanup deliberately continue after an operation fails.
  }
}

export async function runAllFinally(
  operations: readonly (() => Promise<unknown> | undefined)[],
): Promise<void> {
  let hasError = false;
  let firstError: unknown;
  for (const operation of operations) {
    try {
      await operation();
    } catch (error) {
      if (!hasError) firstError = error;
      hasError = true;
    }
  }
  if (hasError) throw firstError;
}

/** Waits for best-effort background work without allowing it to block admission forever. */
export async function waitUntilSettledOrDeadline(
  promise: Promise<unknown>,
  timeoutMs: number,
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([promise, deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function settleInBackground(promise: Promise<unknown>): void {
  // eslint-disable-next-line @typescript-eslint/no-floating-promises -- detached background work is fail-closed by ignoreFailure or its own error boundary
  (async () => {
    await ignoreFailure(promise);
  })();
}

export function normalizedPluginName(value: string): string {
  return value.trim().normalize('NFKC').toLocaleLowerCase('en-US');
}

export function findLocalPlugin(
  snapshot: PluginSnapshot,
  pluginName: string,
): PluginSnapshot['localPlugins'][number] | undefined {
  const key = normalizedPluginName(pluginName);
  return snapshot.localPlugins.find((plugin) => normalizedPluginName(plugin.name) === key);
}
