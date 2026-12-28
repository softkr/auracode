import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runTuiCli } from '../../src/cli/main.js';
import { launchTui } from '../../src/tui/launcher.js';
import { VirtualTerminal } from '../pi-084-upstream/virtual-terminal.js';

/** Runs the real command line and launcher up to Runtime creation and returns its options. */
async function runtimeOptions(args: readonly string[]) {
  const dataDir = await mkdtemp(join(tmpdir(), 'aura-skip-permissions-'));
  const createTuiRuntime = vi.fn(async (_options: Record<string, unknown>) => {
    throw new Error('stop before the Runtime starts');
  });
  const runExec = vi.fn(async () => undefined);
  let errors = '';
  const stream = (write: (text: string) => void) => ({
    destroyed: false,
    writableEnded: false,
    write: (text: string, callback?: () => void) => {
      write(text);
      callback?.();
      return true;
    },
  });
  try {
    await runTuiCli({
      processRef: {
        title: 'test',
        argv: ['bun', 'cli.js', ...args],
        env: {},
        versions: { bun: '1.5.0' },
        stdout: stream(() => undefined),
        stderr: stream((text) => {
          errors += text;
        }),
        exit: () => undefined,
      } as never,
      configureNetworkProxy: () => undefined as never,
      runExec,
      launchTui: (input) =>
        launchTui(
          { ...input, dataDir, terminal: new VirtualTerminal(80, 24), workspaceDir: dataDir },
          {
            installProcessGuards: () => () => undefined,
            loadRuntimeLifecycle: async () => ({
              createTuiRuntime: createTuiRuntime as never,
              shutdownTuiRuntime: async () => true,
            }),
            writeExitMessage: () => undefined,
          },
        ),
    });
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
  return { options: createTuiRuntime.mock.calls[0]?.[0], errors, runExec };
}

describe('--dangerously-skip-permissions', () => {
  it('starts the Runtime in Full access for this process only', async () => {
    const { options } = await runtimeOptions(['--dangerously-skip-permissions', 'hello']);
    expect(options).toMatchObject({
      permissionMode: 'bypassPermissions',
      permissionModeScope: 'process',
    });
  });

  it('leaves the saved permission mode in charge without the flag', async () => {
    const { options } = await runtimeOptions(['hello']);
    expect(options).toBeDefined();
    expect(options).not.toHaveProperty('permissionMode');
    expect(options).not.toHaveProperty('permissionModeScope');
  });

  it('rejects the flag on subcommands instead of ignoring it', async () => {
    const { options, errors, runExec } = await runtimeOptions([
      '--dangerously-skip-permissions',
      'exec',
      'hello',
    ]);
    expect(options).toBeUndefined();
    expect(runExec).not.toHaveBeenCalled();
    expect(errors).toContain('use --permission full with aura exec');
  });
});
