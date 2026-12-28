import {
  AURA_CODE_MIN_BUN_VERSION,
  AURA_CODE_VERSION,
  supportsTuiBunVersion,
} from '../build-info.js';
import type { RawTuiExecOptions } from '../headless/invocation.js';
import { createTuiProgram, type TuiInteractiveLaunchRequest } from './program.js';
import type { AuraProviderCliRequest } from './provider-command.js';
import type { AuraPluginCliRequest } from '../plugin/contract.js';
import type { AuraMcpCliRequest } from './mcp-command.js';
import { tuiErrorDiagnostic } from '../user-facing-failure.js';
import { configureTuiNetworkProxy } from './network-proxy.js';
import { shouldExposeTuiManagedBackendLane } from './environment.js';
import { isAuraInternalFeatureReleased } from '../auth/environment.js';
import type { SystemPromptOverrides } from './system-prompt-options.js';

const OUTPUT_DRAIN_TIMEOUT_MS = 250;
const AURA_CODE_PROCESS_TITLE = 'aura-code';

export interface TuiOutputStream {
  readonly destroyed: boolean;
  readonly writableEnded: boolean;
  write(value: string, callback?: (error?: Error | null) => void): unknown;
  once?(event: 'error', listener: (error: Error) => void): unknown;
  off?(event: 'error', listener: (error: Error) => void): unknown;
}

export interface TuiCliProcess {
  title: string;
  readonly argv: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  readonly versions: { readonly bun?: string };
  readonly stdout: TuiOutputStream;
  readonly stderr: TuiOutputStream;
  exitCode?: number | string;
  exit(code: number): unknown;
}

interface LaunchTuiInput extends TuiInteractiveLaunchRequest {
  readonly version: string;
}

export interface RunTuiCliDependencies {
  readonly processRef?: TuiCliProcess;
  readonly platform?: NodeJS.Platform;
  readonly createProgram?: typeof createTuiProgram;
  readonly launchTui?: (input: LaunchTuiInput) => Promise<void>;
  readonly runExec?: (
    prompt: string | undefined,
    options: RawTuiExecOptions,
    version: string,
  ) => Promise<void>;
  readonly runAcp?: (
    version: string,
    lane?: string,
    systemPromptOverrides?: SystemPromptOverrides,
    ptc?: boolean,
    profile?: string,
  ) => Promise<void>;
  readonly runProvider?: (
    request: AuraProviderCliRequest,
    version: string,
    lane?: string,
  ) => Promise<string>;
  readonly runPlugin?: (
    request: AuraPluginCliRequest,
    version: string,
    lane?: string,
  ) => Promise<string>;
  readonly runMcp?: (
    request: AuraMcpCliRequest,
    version: string,
    lane?: string,
  ) => Promise<string>;
  readonly configureNetworkProxy?: typeof configureTuiNetworkProxy;
  readonly allowStartupEnvironmentSelection?: boolean;
  readonly exposeBunny?: boolean;
  readonly outputDrainTimeoutMs?: number;
}

export async function runTuiCli(dependencies: RunTuiCliDependencies = {}): Promise<void> {
  const processRef = dependencies.processRef ?? process;
  processRef.title = AURA_CODE_PROCESS_TITLE;
  const bunVersion = processRef.versions.bun;
  if (!supportsTuiBunVersion(bunVersion ?? '')) {
    processRef.stderr.write(
      `Aura Code runs on Bun ${AURA_CODE_MIN_BUN_VERSION} or later; ` +
        `${bunVersion ? `the current version is ${bunVersion}` : 'it was started with another runtime'}.\n`,
    );
    processRef.exitCode = 1;
    return;
  }

  let completedCommandExitMode: 'force' | 'natural' | undefined;
  try {
    (dependencies.configureNetworkProxy ?? configureTuiNetworkProxy)({
      environment: processRef.env,
      writeWarning: (message) => processRef.stderr.write(`${message}\n`),
    });
    const createProgram = dependencies.createProgram ?? createTuiProgram;
    await createProgram({
      version: AURA_CODE_VERSION,
      allowStartupEnvironmentSelection: dependencies.allowStartupEnvironmentSelection,
      exposeBunny: dependencies.exposeBunny ?? dependencies.allowStartupEnvironmentSelection,
      exposeManagedBackendLane: shouldExposeTuiManagedBackendLane(),
      exposeAdvisor: isAuraInternalFeatureReleased('advisor'),
      launchTui: async ({
        initialPrompt,
        bunny,
        model,
        advisor,
        sessionId,
        showSessionPicker,
        continueLatestSession,
        workspaceDir,
        tuiMode,
        contextMode,
        ptc,
        skipPermissions,
        lane,
        systemPromptOverrides,
      }) => {
        const launchTui = dependencies.launchTui ?? defaultLaunchTui;
        await launchTui({
          version: AURA_CODE_VERSION,
          ...(initialPrompt ? { initialPrompt } : {}),
          ...(bunny ? { bunny: true } : {}),
          ...(model ? { model } : {}),
          ...(advisor ? { advisor } : {}),
          ...(sessionId ? { sessionId } : {}),
          ...(showSessionPicker ? { showSessionPicker: true } : {}),
          ...(continueLatestSession ? { continueLatestSession: true } : {}),
          ...(workspaceDir ? { workspaceDir } : {}),
          ...(tuiMode ? { tuiMode } : {}),
          ...(contextMode ? { contextMode } : {}),
          ...(ptc !== undefined ? { ptc } : {}),
          ...(skipPermissions ? { skipPermissions: true } : {}),
          ...(lane ? { lane } : {}),
          ...(systemPromptOverrides ? { systemPromptOverrides } : {}),
        });
        completedCommandExitMode = 'force';
      },
      runExec: async (prompt, commandOptions, lane) => {
        const runExec = dependencies.runExec ?? defaultRunExec;
        await runExec(
          prompt,
          lane ? { ...commandOptions, lane } : commandOptions,
          AURA_CODE_VERSION,
        );
        completedCommandExitMode = 'natural';
      },
      runAcp: async (lane, systemPromptOverrides, ptc, profile) => {
        const runAcp = dependencies.runAcp ?? defaultRunAcp;
        await (profile !== undefined
          ? runAcp(AURA_CODE_VERSION, lane, systemPromptOverrides, ptc, profile)
          : ptc !== undefined
            ? runAcp(AURA_CODE_VERSION, lane, systemPromptOverrides, ptc)
            : systemPromptOverrides
              ? runAcp(AURA_CODE_VERSION, lane, systemPromptOverrides)
              : runAcp(AURA_CODE_VERSION, lane));
        completedCommandExitMode = 'natural';
      },
      runProvider: async (request, lane) => {
        const runProvider = dependencies.runProvider ?? defaultRunProvider;
        processRef.stdout.write(`${await runProvider(request, AURA_CODE_VERSION, lane)}\n`);
        completedCommandExitMode = 'natural';
      },
      runPlugin: async (request, lane) => {
        const runPlugin = dependencies.runPlugin ?? defaultRunPlugin;
        processRef.stdout.write(`${await runPlugin(request, AURA_CODE_VERSION, lane)}\n`);
        completedCommandExitMode = 'natural';
      },
      runMcp: async (request, lane) => {
        const runMcp = dependencies.runMcp ?? defaultRunMcp;
        processRef.stdout.write(`${await runMcp(request, AURA_CODE_VERSION, lane)}\n`);
        completedCommandExitMode = 'natural';
      },
    }).parseAsync(processRef.argv, { from: 'node' });

    if (completedCommandExitMode) {
      const exitCode = typeof processRef.exitCode === 'number' ? processRef.exitCode : 0;
      await Promise.all([
        drainTuiOutput(
          processRef.stdout,
          dependencies.outputDrainTimeoutMs ?? OUTPUT_DRAIN_TIMEOUT_MS,
        ),
        drainTuiOutput(
          processRef.stderr,
          dependencies.outputDrainTimeoutMs ?? OUTPUT_DRAIN_TIMEOUT_MS,
        ),
      ]);
      if (
        (dependencies.platform ?? process.platform) === 'win32' &&
        completedCommandExitMode === 'natural'
      ) {
        processRef.exitCode = exitCode;
      } else {
        processRef.exit(exitCode);
      }
    }
  } catch (error) {
    processRef.stderr.write(`${tuiErrorDiagnostic(error)}\n`);
    processRef.exitCode = 1;
  }
}

export function drainTuiOutput(stream: TuiOutputStream, timeoutMs: number): Promise<void> {
  if (stream.destroyed || stream.writableEnded) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const onError = () => finish(true);
    const finish = (awaitingErrorEvent = false) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      if (!awaitingErrorEvent) stream.off?.('error', onError);
      resolve();
    };
    timeout = setTimeout(finish, timeoutMs);
    timeout.unref?.();
    stream.once?.('error', onError);
    try {
      stream.write('', (error) => finish(Boolean(error)));
    } catch {
      finish();
    }
  });
}

async function defaultLaunchTui(input: LaunchTuiInput): Promise<void> {
  const { launchTui } = await import('../tui/launcher.js');
  await launchTui(input);
}

async function defaultRunExec(
  prompt: string | undefined,
  options: RawTuiExecOptions,
  version: string,
): Promise<void> {
  const { runTuiExecCommand } = await import('./run-exec-command.js');
  await runTuiExecCommand(prompt, options, version);
}

async function defaultRunAcp(
  version: string,
  lane?: string,
  systemPromptOverrides?: SystemPromptOverrides,
  ptc?: boolean,
  profile?: string,
): Promise<void> {
  const { runTuiAcpCommand } = await import('./run-acp-command.js');
  await (profile !== undefined
    ? runTuiAcpCommand(version, {}, lane, systemPromptOverrides, ptc, profile)
    : ptc !== undefined
      ? runTuiAcpCommand(version, {}, lane, systemPromptOverrides, ptc)
      : systemPromptOverrides
        ? runTuiAcpCommand(version, {}, lane, systemPromptOverrides)
        : runTuiAcpCommand(version, {}, lane));
}

async function defaultRunProvider(
  request: AuraProviderCliRequest,
  version: string,
  lane?: string,
): Promise<string> {
  const { runAuraProviderCommand } = await import('./provider-command.js');
  return runAuraProviderCommand({ request, version, lane });
}

async function defaultRunPlugin(
  request: AuraPluginCliRequest,
  version: string,
  lane?: string,
): Promise<string> {
  const { runAuraPluginCommand } = await import('./plugin-command.js');
  return runAuraPluginCommand({ request, version, lane });
}

async function defaultRunMcp(
  request: AuraMcpCliRequest,
  version: string,
  lane?: string,
): Promise<string> {
  const { runAuraMcpCommand } = await import('./mcp-command.js');
  return runAuraMcpCommand({ request, version, lane });
}
