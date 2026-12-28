import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { Aura, AuraNotFoundError, AuraVersionError } from '../src/index.js';
import {
  buildSpawnCommand,
  findOnPath,
  parseCmdShim,
  resolveCli,
  resolvePackageEntry,
} from '../src/cli-resolver.js';
import {
  checkCliVersion,
  MIN_CLI_VERSION,
  parseVersion,
  satisfiesMinimum,
} from '../src/version.js';
import { FAKE_AURA, fakeClient, fixture, tempDir } from './helpers.js';

const isWindows = process.platform === 'win32';

/** Creates a platform-native `aura` launcher in a fresh directory that runs the fake CLI. */
function installLauncher(name = 'aura'): string {
  const dir = tempDir();
  if (isWindows) {
    mkdirSync(join(dir, 'node_modules', 'fake'), { recursive: true });
    writeFileSync(join(dir, 'node_modules', 'fake', 'aura.mjs'), readFileSync(FAKE_AURA));
    writeFileSync(
      join(dir, `${name}.cmd`),
      `@ECHO off\r\n"%_prog%"  "%dp0%\\node_modules\\fake\\aura.mjs" %*\r\n`,
    );
  } else {
    const launcher = join(dir, name);
    writeFileSync(launcher, `#!/bin/sh\nexec "${process.execPath}" "${FAKE_AURA}" "$@"\n`);
    chmodSync(launcher, 0o755);
  }
  return dir;
}

describe('CLI resolution', () => {
  it('prefers an explicit bin', () => {
    expect(resolveCli({ bin: FAKE_AURA, env: {} })).toEqual({
      kind: 'bun',
      path: FAKE_AURA,
      source: 'option',
    });
  });

  it('resolves bin.aura of an installed @softkr/auracode package and runs it with Bun', async () => {
    // The workspace links a test double under the CLI package name.
    const sdkSource = new URL('../src/cli-resolver.ts', import.meta.url).href;
    expect(resolvePackageEntry([sdkSource])).toBe(FAKE_AURA);

    const turn = await new Aura({
      env: { PATH: '', FAKE_AURA_FIXTURE: fixture('resumed') },
    })
      .startThread()
      .run('hi');
    expect(turn.finalResponse).toMatch(/^I wrote exactly/u);
  });

  it('falls back to aura on PATH', async () => {
    const dir = installLauncher();
    const env = { PATH: dir, PATHEXT: '.CMD' };

    const cli = resolveCli({ env, packageSearchFrom: [], projectSearchFrom: tempDir() });
    expect(cli.source).toBe('path');
    // Windows .cmd shims resolve to their JS entry, avoiding cmd.exe.
    expect(cli.kind).toBe(isWindows ? 'bun' : 'exec');
    expect(findOnPath('aura', env)).toBeTruthy();

    const turn = await new Aura({
      bin: 'aura',
      env: { ...env, FAKE_AURA_FIXTURE: fixture('resumed') },
    })
      .startThread()
      .run('hi');
    expect(turn.status).toBe('succeeded');
  });

  it('throws AuraNotFoundError with an install hint when nothing is found', async () => {
    const empty = tempDir();
    expect(() =>
      resolveCli({ env: { PATH: empty }, packageSearchFrom: [], projectSearchFrom: empty }),
    ).toThrow(AuraNotFoundError);
    const error = await new Aura({ bin: join(empty, 'missing-aura'), env: { PATH: empty } })
      .startThread()
      .run('x')
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuraNotFoundError);
    expect((error as Error).message).toContain('https://github.com/softkr/auracode.git');
  });

  it('extracts the JS entry from npm and pnpm cmd shims', () => {
    const dir = tempDir();
    mkdirSync(join(dir, 'node_modules', '@softkr', 'auracode', 'dist'), { recursive: true });
    writeFileSync(join(dir, 'node_modules', '@softkr', 'auracode', 'dist', 'index.js'), '');
    const shim = join(dir, 'aura.cmd');
    const npm = `endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@softkr\\auracode\\dist\\index.js" %*`;
    const pnpm = `"%~dp0\\node_modules\\@softkr\\auracode\\dist\\index.js" %*`;
    const entry = join(dir, 'node_modules', '@softkr', 'auracode', 'dist', 'index.js');

    expect(parseCmdShim(npm, shim)).toBe(entry);
    expect(parseCmdShim(pnpm, shim)).toBe(entry);
    expect(parseCmdShim('@echo off\r\nnative.exe %*', shim)).toBeUndefined();
  });

  it('never starts a batch file through a shell', () => {
    const dir = tempDir();
    const shim = join(dir, 'aura.cmd');
    writeFileSync(shim, '@echo off\r\nnative-launcher.exe %*\r\n');

    // Without a resolvable JS entry the SDK asks for one instead of falling back to cmd.exe.
    expect(() => resolveCli({ bin: shim, env: {}, platform: 'win32' })).toThrow(
      /Found .*aura\.cmd, but could not determine the JS entry it runs/u,
    );
    expect(
      buildSpawnCommand({ kind: 'exec', path: 'C:\\bin\\aura.exe', source: 'path' }, ['exec']),
    ).toEqual({
      command: 'C:\\bin\\aura.exe',
      args: ['exec'],
    });
  });

  it.skipIf(isWindows)('does not run Bun configuration of the working directory', () => {
    const dir = tempDir();
    const marker = join(dir, 'preload-ran');
    writeFileSync(join(dir, 'bunfig.toml'), 'preload = ["./preload.js"]\n');
    writeFileSync(join(dir, 'preload.js'), `require('fs').writeFileSync(${JSON.stringify(marker)}, '')`);
    writeFileSync(join(dir, '.env'), 'AURA_FOLDER_ENV=loaded\n');
    const entry = join(dir, 'entry.js');
    writeFileSync(entry, 'process.stdout.write(String(process.env.AURA_FOLDER_ENV))');

    const { command, args } = buildSpawnCommand({ kind: 'bun', path: entry, source: 'option' }, []);
    const result = spawnSync(command, args, { cwd: dir, encoding: 'utf8' });

    expect(result.stdout).toBe('undefined');
    expect(existsSync(marker)).toBe(false);
  });
});

describe('CLI version check', () => {
  it('compares major.minor.patch and accepts preview builds of the minimum', () => {
    const satisfies = (text: string): boolean => {
      const version = parseVersion(text);
      const minimum = parseVersion(MIN_CLI_VERSION);
      if (!version || !minimum) throw new Error(`unparseable version ${text}`);
      return satisfiesMinimum(version, minimum);
    };
    expect(MIN_CLI_VERSION).toBe('0.6.3');
    expect(satisfies('0.6.3-preview.1')).toBe(true);
    expect(satisfies('0.6.3')).toBe(true);
    expect(satisfies('0.6.5')).toBe(true);
    expect(satisfies('0.7.0-preview.1015121')).toBe(true);
    expect(satisfies('aura 0.7.1')).toBe(true);
    expect(satisfies('1.0.0')).toBe(true);
    expect(satisfies('0.6.2')).toBe(false);
  });

  it('accepts this repository CLI and the minimum, and rejects the version before it', async () => {
    const cli = resolveCli({ bin: FAKE_AURA, env: {} });
    const repoVersion = (
      JSON.parse(
        readFileSync(fileURLToPath(new URL('../../tui/package.json', import.meta.url)), 'utf8'),
      ) as {
        version: string;
      }
    ).version;
    await expect(checkCliVersion(cli, { FAKE_AURA_VERSION: MIN_CLI_VERSION })).resolves.toBe(
      MIN_CLI_VERSION,
    );
    await expect(checkCliVersion(cli, { FAKE_AURA_VERSION: repoVersion })).resolves.toBe(
      repoVersion,
    );
    await expect(checkCliVersion(cli, { FAKE_AURA_VERSION: '0.7.0' })).resolves.toBe('0.7.0');
    await expect(checkCliVersion(cli, { FAKE_AURA_VERSION: '0.6.2' })).rejects.toBeInstanceOf(
      AuraVersionError,
    );
  });

  it('rejects an older CLI before running', async () => {
    const error = await fakeClient({ FAKE_AURA_VERSION: '0.6.2' })
      .startThread()
      .run('x')
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuraVersionError);
    expect((error as AuraVersionError).version).toBe('0.6.2');
    expect((error as Error).message).toContain('aura update');
  });

  it('checks the version once per client', async () => {
    const log = join(tempDir(), 'versions.log');
    const aura = fakeClient({
      FAKE_AURA_FIXTURE: fixture('resumed'),
      FAKE_AURA_VERSION_LOG: log,
    });
    await aura.startThread().run('a');
    await aura.startThread().run('b');
    expect(readFileSync(log, 'utf8')).toBe('version\n');
  });
});
