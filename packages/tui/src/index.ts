#!/usr/bin/env -S bun --no-env-file --config=/dev/null

import {
  configureTuiRuntimeEnvironment,
  resolveTuiStartupEnvironmentOption,
} from './cli/environment.js';
import { isTuiWorkspaceRun } from './build-info.js';
import { paintFirstFrame } from './tui/first-frame.js';

function isHelpOrVersionOnly(argv: readonly string[]): boolean {
  return argv.some(
    (arg) => arg === '--help' || arg === '-h' || arg === '--version' || arg === '-V',
  );
}

async function main(): Promise<void> {
  const workspaceRun = isTuiWorkspaceRun();
  const rawArgs = process.argv.slice(2);
  let startupBuildEnvironment: ReturnType<typeof resolveTuiStartupEnvironmentOption>;
  let dataDir: string | undefined;
  try {
    startupBuildEnvironment = resolveTuiStartupEnvironmentOption(rawArgs, workspaceRun);
    const { getTuiDataDirPath } = await import('./runtime/data-dir.js');
    try {
      dataDir = getTuiDataDirPath();
    } catch (profileError) {
      if (!isHelpOrVersionOnly(rawArgs)) throw profileError;
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
    return;
  }
  configureTuiRuntimeEnvironment({
    ...(dataDir ? { dataDir } : {}),
    ...(startupBuildEnvironment ? { startupBuildEnvironment } : {}),
  });
  const { runTuiCli } = await import('./cli/main.js');
  await runTuiCli({
    allowStartupEnvironmentSelection: workspaceRun,
    exposeBunny: workspaceRun,
  });
}

paintFirstFrame();
await main();
