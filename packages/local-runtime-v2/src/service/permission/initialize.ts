import type {
  LocalPermissionServiceDeps,
  LocalPermissionService,
  LocalPermissionHostHandle,
} from './contracts.js';
/**
 * Wires the permission system into pi-agent local-runtime.
 *
 * Builds a thin facade (`LocalPermissionFacade`) backed by:
 *   - the deterministic decision pipeline (Permission Core by default,
 *     `PermissionEngine` as checker registry and explicit rollback, plus the
 *     `evaluateBashStatic` / `decideUnknownToolPathCapabilities` primitives —
 *     see `permission/tools/`)
 *
 * Facade surface:
 *   - `checkPermission(params): Promise<{behavior, reason, requestId?, ruleContents?, …}>`
 *     — consumed by `api/routes/permissions.ts` and the
 *     `beforeLocalToolCall` hook. Routes own the pending-request map + waiter
 *     + permission.ask Global Event flow; the facade is a pure decision function
 *     from their POV.
 *   - `runStartupAliasSeed(): Promise<void>` — seeds acceptEdits allow rules.
 *
 * Wire surface:
 *   - HTTP endpoints (`/permission/{rules,check,update,requests,batch-reply}`).
 *   - UI `'allowOnce'` / `'allowAlways'` / `'deny'` decision strings.
 *   - PermissionMode (`default` / `auto` / `bypassPermissions`); the facade
 *     maps these internally to an `AskForApproval` policy.
 */

import {
  configurePermissionHost,
  type PermissionHostUtils,
} from '@mavis/permission';

import { logger as runtimeLogger } from '../../infra/logging/logger.js';
import { LocalPermissionFacade } from './decision/facade.js';

type PermissionHostLogger = NonNullable<PermissionHostUtils['logger']>;

function createPermissionHostLogger(
  bindings: Readonly<Record<string, unknown>> = {},
): PermissionHostLogger {
  const fields = (arg: unknown): Record<string, unknown> =>
    arg !== null && typeof arg === 'object' && !Array.isArray(arg)
      ? (arg as Record<string, unknown>)
      : { value: arg };
  const write = (
    level: 'info' | 'warn' | 'error',
    arg: unknown,
    message?: string,
    args: readonly unknown[] = [],
  ): void => {
    runtimeLogger[level](
      {
        ...bindings,
        ...fields(arg),
        ...(args.length > 0 ? { args } : {}),
      },
      message ?? 'permission.internal',
    );
  };
  return {
    trace: () => undefined,
    debug: () => undefined,
    info: (arg, message, ...args) => write('info', arg, message, args),
    warn: (arg, message, ...args) => write('warn', arg, message, args),
    error: (arg, message, ...args) => write('error', arg, message, args),
    fatal: (arg, message, ...args) => write('error', arg, message, args),
    child: (extra) => createPermissionHostLogger({ ...bindings, ...extra }),
  };
}

const permissionHostLogger = createPermissionHostLogger();

/**
 * Build a LocalPermissionService (= LocalPermissionFacade) wired to local-
 * runtime adapters, and register the permission host
 * ports. Idempotent host registration (last-write-wins per field), so calling
 * this alongside cron's `configureCronHost({ datetimeHelpers })` is safe.
 * @internal Exported only for focused tests.
 */
export function createLocalPermissionService(
  deps: LocalPermissionServiceDeps,
): LocalPermissionService {
  configurePermissionHost({
    logger: permissionHostLogger,
  });

  const service = new LocalPermissionFacade({
    ruleStore: deps.ruleStore,
    pluginHookPermissionStore: deps.pluginHookPermissionStore,
    configGetter: deps.configGetter,
    getSessionById: deps.getSessionById,
    getLocalAgent: deps.getLocalAgent,
    shellFamily: deps.shellFamily,
    skipWindowsHardSafetyChecks: deps.skipWindowsHardSafetyChecks,
    metricsClient: deps.metricsClient,
  });
  // Fire-and-forget: when the persisted permissionMode is `acceptEdits`, seed
  // the global edit/write/apply_patch allow rules so the rest of the runtime
  // can treat the effective mode as `default`.
  observeStartupAliasSeed(service);

  return service;
}

function observeStartupAliasSeed(service: LocalPermissionFacade): void {
  const seed = async (): Promise<void> => {
    try {
      await service.runStartupAliasSeed();
    } catch {
      // Swallow — startup seed is non-critical; the next check will surface
      // any persistent rule store failure.
    }
  };
  queueMicrotask(seed as () => void);
}

const _serviceCache = new WeakMap<object, LocalPermissionService>();

export function resolveLocalPermissionService(
  host: LocalPermissionHostHandle,
): LocalPermissionService {
  let service = _serviceCache.get(host.permissionRules);
  if (!service) {
    service = createLocalPermissionService({
      configGetter: host.configGetter,
      ruleStore: host.permissionRules,
      pluginHookPermissionStore: host.pluginHookPermissionStore,
      getSessionById: (sessionId) => host.getSessionById(sessionId),
      getLocalAgent: (agentName) => host.agentRoutes.getLocalAgent(agentName),
      configUpdater: (body) => host.configUpdater(body),
      shellFamily: host.shellFamily,
      skipWindowsHardSafetyChecks: host.skipWindowsHardSafetyChecks,
      metricsClient: host.metricsClient,
    });
    _serviceCache.set(host.permissionRules, service);
  }
  return service;
}


export type { LocalPermissionService } from './contracts.js';
export type { LocalPermissionHostHandle } from './contracts.js';
