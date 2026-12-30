import type {
  CreateLocalRuntimeHostOptions,
  LocalRuntimeConfig,
} from '@mavis/local-runtime-v2/process-local';
import { getDefaultLocalRuntimeConfig } from '@mavis/local-runtime-v2';
import {
  ConfigFileError,
  getRuntimeBuildEnv,
  readExplicitBetaFeatureFromFile,
  resolveEffectivePtc,
} from '@mavis/config';
import { assertNestedRuntimeAllowed } from '@mavis/shared/nested-runtime-guard';
import {
  createEmbeddedRuntimeHost,
  type EmbeddedRuntimeHost,
  type EmbeddedRuntimeHostOptions,
  type EmbeddedRuntimeHostFactory,
} from './embedded-host.js';
import { createTuiRuntimeLogging, type TuiRuntimeLogging } from './logging.js';
import { TuiRuntimeAdapter } from './adapter.js';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';
import {
  createTuiObservability,
  noopTuiObservability,
  type TuiObservability,
  type TuiObservabilitySurface,
} from '../observability/index.js';
import { resolveAuraDataEnvironment } from '../auth/environment.js';
import {
  createTuiBrowserProvider,
  disposeTuiBrowserSessionStorage,
  type TuiBrowserProvider,
} from './browser-provider.js';
import type { TuiPermissionMode } from '../application/permission-mode.js';
import type { AuraContextMode } from '@mavis/protocol/local';
import { resolveTuiManagedBackendLane } from '../cli/environment.js';

// Runtime components own dependency-ordered bounded drains of up to 20 seconds.
// This outer process ceiling must cover the whole close graph, not race one component budget.
const DEFAULT_RUNTIME_SHUTDOWN_TIMEOUT_MS = 60_000;

export interface CreateTuiRuntimeOptions {
  dataDir: string;
  workspaceDir: string;
  version: string;
  configPath?: string;
  promptMode?: CreateLocalRuntimeHostOptions['promptMode'];
  systemPromptOverrides?: CreateLocalRuntimeHostOptions['systemPromptOverrides'];
  surface?: TuiObservabilitySurface;
  /** Product default for new Sessions; does not change the embedded Runtime identity. */
  defaultAgentName?: string;
  /**
   * `--ptc` (true) or `--no-ptc` (false): new Sessions in this process take this tool call
   * mode regardless of `beta.ptc`. Held in memory only; config.yaml is never rewritten by it.
   */
  ptcLaunchOverride?: boolean;
  /**
   * The interactive TUI and `aura exec`: PTC (`beta.ptc`) and its saved scripts and session
   * store (`beta.ptcScripts`, `beta.ptcStore`) default to on in every build, the public
   * production build included. A value written in config.yaml still wins, so `false` turns
   * each one off. Other surfaces (ACP, app-server) keep the build default.
   */
  ptcDefaultOn?: boolean;
  observability?: TuiObservability;
  permissionMode?: NonNullable<LocalRuntimeConfig['permissionMode']>;
  /**
   * Where a permission mode change applies. `profile` (default) persists it to
   * the config.yaml shared with Desktop and other Runtimes on the profile;
   * `process` keeps it in this process's memory, like the `permissionMode` launch
   * override, and never rewrites config.yaml.
   */
  permissionModeScope?: 'profile' | 'process';
  contextMode?: AuraContextMode;
  lane?: string;
}

export interface CreateTuiRuntimeDependencies {
  factory?: EmbeddedRuntimeHostFactory;
  getConfig?: () => LocalRuntimeConfig;
  configSource?: 'default' | 'explicit';
  createLogging?: (dataDir: string) => TuiRuntimeLogging;
  createBrowserProvider?: (
    ...args: Parameters<typeof createTuiBrowserProvider>
  ) => TuiBrowserProvider | undefined | Promise<TuiBrowserProvider | undefined>;
  readExplicitBetaFeature?: typeof readExplicitBetaFeatureFromFile;
  createObservability?: typeof createTuiObservability;
  getDataEnvironment?: typeof resolveAuraDataEnvironment;
}

export interface CreatedTuiRuntime {
  host: EmbeddedRuntimeHost;
  adapter: TuiRuntimeAdapter;
  browserProvider?: TuiBrowserProvider;
  logDirectory: string;
  observability: TuiObservability;
  shutdownLogging(): Promise<void>;
}

export async function createTuiRuntime(
  options: CreateTuiRuntimeOptions,
  dependencies: CreateTuiRuntimeDependencies = {},
): Promise<CreatedTuiRuntime> {
  assertNestedRuntimeAllowed();
  const getSourceConfig = dependencies.getConfig ?? getDefaultLocalRuntimeConfig;
  const configPath = options.configPath ?? join(options.dataDir, 'config.yaml');
  const browserUseToolingEnabled = readBrowserUseToolingEnabled(
    configPath,
    dependencies.readExplicitBetaFeature ?? readExplicitBetaFeatureFromFile,
  );
  const ptcSubfeatureDefaults = options.ptcDefaultOn
    ? readPtcSubfeatureDefaults(
        configPath,
        dependencies.readExplicitBetaFeature ?? readExplicitBetaFeatureFromFile,
      )
    : undefined;
  const getConfig = (): LocalRuntimeConfig => {
    const config = getSourceConfig();
    return {
      ...config,
      ...(options.ptcDefaultOn ? { ptcSurfaceDefault: true } : {}),
      beta: {
        ...config.beta,
        browserUseTooling: browserUseToolingEnabled,
        // `beta.ptc` is re-read on every call so the /settings switch applies to the next Session;
        // the two subfeatures are read once, like the Runtime itself reads them at startup.
        ...(options.ptcDefaultOn && config.explicitPtc === undefined ? { ptc: true } : {}),
        ...ptcSubfeatureDefaults,
      },
    };
  };
  // Reject unreadable or unsafe config before the Runtime starts.
  getConfig();
  const bedrockLane = resolveTuiManagedBackendLane(options.lane, getRuntimeBuildEnv());
  const routingContext = bedrockLane ? { bedrockLane } : undefined;
  const ownsObservability = options.observability === undefined;
  const observability =
    options.observability ??
    (dependencies.createObservability ?? createTuiObservability)(options.dataDir, {
      surface: options.surface ?? 'inspection',
    });
  const logging = (dependencies.createLogging ?? createTuiRuntimeLogging)(options.dataDir);
  let processPermissionMode = options.permissionMode;
  const hostOptions: EmbeddedRuntimeHostOptions = {
    dataDir: options.dataDir,
    defaultWorkspaceDir: options.workspaceDir,
    appVersion: options.version,
    ...(options.promptMode ? { promptMode: options.promptMode } : {}),
    ...(options.systemPromptOverrides
      ? { systemPromptOverrides: options.systemPromptOverrides }
      : {}),
    configGetter: () => {
      const config = getConfig();
      return {
        ...config,
        dataDir: options.dataDir,
        ...(processPermissionMode ? { permissionMode: processPermissionMode } : {}),
        // Short-lived protocol and automation surfaces (ACP, exec, inspection) must not trigger
        // full-profile storage retention sweeps or SQLite page reclaim on cold start.
        ...(options.surface === 'acp' ||
        options.surface === 'headless' ||
        options.surface === 'inspection'
          ? { smartCleanup: { ...config.smartCleanup, enabled: false } }
          : {}),
        beta: {
          ...config.beta,
          ...(options.ptcLaunchOverride !== undefined ? { ptc: options.ptcLaunchOverride } : {}),
        },
      };
    },
    configSource: dependencies.configSource,
    ...(routingContext ? { routingContextGetter: () => routingContext } : {}),
    capabilities: {
      questionnaireReply: options.surface !== 'headless',
      permissionPrompt: options.surface !== 'headless',
      elicitation: options.surface !== 'headless',
    },
    ...(options.surface === 'headless' ||
    options.surface === 'acp' ||
    (dependencies.getDataEnvironment ?? resolveAuraDataEnvironment)() === 'test'
      ? { startupExecutionPolicy: 'quarantined' as const }
      : {}),
    promptSuggestionSurface: options.surface === 'tui',
    promptSuggestionUngated: options.surface === 'tui',
    partialStreamRecoverySurface: options.surface === 'tui',
  };
  const startupStartedAt = performance.now();
  if (ownsObservability) {
    observability.recordStartup({
      phase: 'runtime.initialize',
      outcome: 'started',
    });
  }
  let browserProvider: TuiBrowserProvider | undefined;
  try {
    browserProvider = await (dependencies.createBrowserProvider ?? createTuiBrowserProvider)(
      options.dataDir,
      getConfig(),
    );
    const host = await logging.runDuringStartup(() =>
      createEmbeddedRuntimeHost(
        {
          ...hostOptions,
          ...(browserProvider ? { browserAdapter: browserProvider } : {}),
        },
        dependencies.factory,
      ),
    );
    if (ownsObservability) {
      observability.recordStartup({
        phase: 'runtime.initialize',
        outcome: 'succeeded',
        durationMs: performance.now() - startupStartedAt,
      });
    }
    return {
      host,
      adapter: new TuiRuntimeAdapter(host.cliService, {
        ...(options.defaultAgentName !== undefined
          ? { defaultAgentName: options.defaultAgentName }
          : {}),
        workspaceDir: options.workspaceDir,
        observability,
        ...(options.ptcLaunchOverride !== undefined
          ? {
              ptcLaunchOverride: true,
              // Re-read after each write and never carries the override; an unset value
              // follows this surface's default.
              readSavedPtc: () => resolveEffectivePtc(getConfig()).mode === 'ptc',
            }
          : {}),
        ...(options.contextMode ? { contextMode: options.contextMode } : {}),
        ...(options.permissionModeScope ? { permissionModeScope: options.permissionModeScope } : {}),
        processPermissionMode: {
          set: (mode: TuiPermissionMode) => {
            processPermissionMode = mode;
          },
          clear: () => {
            const previous = processPermissionMode;
            processPermissionMode = undefined;
            return () => {
              processPermissionMode = previous;
            };
          },
        },
        onSessionDeleted: browserProvider?.disposeSession
          ? browserProvider.disposeSession.bind(browserProvider)
          : (sessionId) => disposeTuiBrowserSessionStorage(options.dataDir, sessionId),
      }),
      ...(browserProvider ? { browserProvider } : {}),
      logDirectory: logging.logDirectory,
      observability,
      shutdownLogging: () => logging.shutdown(),
    };
  } catch (error) {
    if (ownsObservability) {
      observability.recordStartup({
        phase: 'runtime.initialize',
        outcome: 'failed',
        durationMs: performance.now() - startupStartedAt,
        errorKind: errorKind(error),
      });
    }
    const cleanupFailures: unknown[] = [];
    if (browserProvider) {
      try {
        await browserProvider.close();
      } catch (cleanupError) {
        cleanupFailures.push(cleanupError);
      }
    }
    try {
      await logging.shutdown();
    } catch (cleanupError) {
      cleanupFailures.push(cleanupError);
    }
    if (ownsObservability) {
      try {
        await observability.flush();
      } catch (cleanupError) {
        cleanupFailures.push(cleanupError);
      }
    }
    if (cleanupFailures.length > 0) {
      throw new AggregateError(
        [error, ...cleanupFailures],
        'Aura Code Runtime startup cleanup failed.',
      );
    }
    throw error;
  }
}

/**
 * TUI Browser is on unless this data directory's config.yaml sets
 * `beta.browserUseTooling: false`. The shared Desktop default is ignored on
 * purpose: Desktop activation is Plugin-managed. A missing config.yaml means
 * the default; an unreadable or invalid one keeps Browser off, and startup
 * rejects that config anyway.
 */
function readBrowserUseToolingEnabled(
  configPath: string,
  readFeature: typeof readExplicitBetaFeatureFromFile,
): boolean {
  try {
    return readFeature(configPath, 'browserUseTooling') !== false;
  } catch (error) {
    return (
      error instanceof ConfigFileError &&
      (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ENOENT'
    );
  }
}

/**
 * `beta.ptcScripts` and `beta.ptcStore` for a surface that defaults PTC on: on unless config.yaml
 * sets them. A missing config.yaml means unset; an unreadable or invalid one keeps the build
 * default, and startup rejects that config anyway.
 */
function readPtcSubfeatureDefaults(
  configPath: string,
  readFeature: typeof readExplicitBetaFeatureFromFile,
): { ptcScripts?: true; ptcStore?: true } {
  const defaults: { ptcScripts?: true; ptcStore?: true } = {};
  for (const feature of ['ptcScripts', 'ptcStore'] as const) {
    try {
      if (readFeature(configPath, feature) === undefined) defaults[feature] = true;
    } catch (error) {
      if (
        error instanceof ConfigFileError &&
        (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ENOENT'
      ) {
        defaults[feature] = true;
      }
    }
  }
  return defaults;
}

export interface TuiRuntimeShutdownDependencies {
  reportFailure?: (step: string, error: unknown) => void;
  shutdownTimeoutMs?: number;
}

export async function shutdownTuiRuntime(
  runtime: CreatedTuiRuntime,
  dependencies: TuiRuntimeShutdownDependencies = {},
): Promise<boolean> {
  const observability = runtime.observability ?? noopTuiObservability;
  const shutdownStartedAt = performance.now();
  observability.recordStartup({
    phase: 'runtime.shutdown',
    outcome: 'started',
  });
  const reportFailure =
    dependencies.reportFailure ??
    ((step: string, error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`[aura-code] ${step} cleanup failed: ${message}\n`);
    });
  const shutdownTimeoutMs = normalizeShutdownTimeout(dependencies.shutdownTimeoutMs);
  const shutdownDeadline = shutdownStartedAt + shutdownTimeoutMs;
  const timedOut = Symbol('shutdown timeout');
  let failed = false;
  const cleanup = async (step: string, operation: () => void | Promise<void>): Promise<void> => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      // Invoke every owner in order even when only an immediate cleanup can still finish.
      const operationPromise = Promise.resolve(operation());
      void operationPromise.catch(() => undefined);
      const remainingMs = Math.max(0, shutdownDeadline - performance.now());
      const timeoutPromise =
        remainingMs > 0
          ? new Promise<typeof timedOut>((resolve) => {
              // Keep headless alive until it can publish the bounded shutdown result.
              timeout = setTimeout(() => resolve(timedOut), remainingMs);
            })
          : Promise.resolve(timedOut);
      const result = await Promise.race([operationPromise, timeoutPromise]);
      if (result === timedOut) {
        failed = true;
        reportCleanupTimeout(step, shutdownTimeoutMs);
      }
    } catch (error) {
      failed = true;
      try {
        reportFailure(step, error);
      } catch {
        // A reporting sink must not prevent the remaining owners from closing.
      }
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  };

  await cleanup('embedded Runtime', () => runtime.host.apiHost.close());
  await cleanup('Browser provider', () => runtime.browserProvider?.close());
  await cleanup('runtime logging', () => runtime.shutdownLogging());
  observability.recordStartup({
    phase: 'runtime.shutdown',
    outcome: failed ? 'failed' : 'succeeded',
    durationMs: performance.now() - shutdownStartedAt,
  });
  await cleanup('runtime observability', () => observability.flush());
  return failed;

  function reportCleanupTimeout(step: string, timeoutMs: number): void {
    try {
      reportFailure(step, new Error(`Runtime shutdown deadline exceeded after ${timeoutMs}ms`));
    } catch {
      // A reporting sink must not prevent the remaining owners from closing.
    }
  }
}

function errorKind(error: unknown): string {
  if (error instanceof Error && error.name) return error.name;
  return typeof error;
}

function normalizeShutdownTimeout(timeoutMs: number | undefined): number {
  if (timeoutMs === undefined || !Number.isFinite(timeoutMs)) {
    return DEFAULT_RUNTIME_SHUTDOWN_TIMEOUT_MS;
  }
  return Math.max(0, timeoutMs);
}
