import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionFromTag } from './lib/cli-release.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const version = versionFromTag(process.env.AURA_RELEASE_TAG);
if (!process.env.AURA_RELEASE_ARCHIVE) throw new Error('AURA_RELEASE_ARCHIVE is required.');
if (!['linux', 'darwin'].includes(process.platform)) throw new Error('Package validation currently supports Linux and macOS.');
const archive = path.resolve(process.env.AURA_RELEASE_ARCHIVE);
const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
assert.equal(readFileSync(`${archive}.sha256`, 'utf8'), `${sha256}  ${path.basename(archive)}\n`, 'Release archive checksum mismatch');
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const temporary = mkdtempSync(path.join(tmpdir(), 'aura-package-install-'));
try {
  // No global install or real user profile is modified. Dependencies and the
  // generated launcher must resolve from this fresh installation alone.
  const prefix = path.join(temporary, 'install');
  const home = path.join(temporary, 'home');
  mkdirSync(home);
  const env = {
    ...process.env, HOME: home, USERPROFILE: home,
    AURA_DATA_DIR: path.join(home, 'data'), MAVIS_DATA_DIR: path.join(home, 'data'),
    AURA_OFFLINE: '1',
  };
  for (const name of Object.keys(env)) {
    if (/^(?:npm_config_|BUN_CONFIG_)/i.test(name)) delete env[name];
  }
  Object.assign(env, { BUN_INSTALL: prefix, BUN_INSTALL_CACHE_DIR: path.join(temporary, 'bun-cache') });
  delete env.BUN_INSTALL_GLOBAL_DIR;
  delete env.BUN_INSTALL_BIN;
  delete env.NODE_PATH;
  delete env.NODE_OPTIONS;
  execFileSync(process.execPath, ['install', '--global', '--registry=https://registry.npmjs.org/', archive],
    { cwd: home, env, stdio: 'inherit', timeout: 300000 });
  const installed = path.join(prefix, 'install/global/node_modules/@softkr/auracode');
  const release = JSON.parse(readFileSync(path.join(installed, 'release.json'), 'utf8'));
  assert.equal(release.version, version);
  assert.equal(release.tag, process.env.AURA_RELEASE_TAG);
  assert.equal(release.revision, revision);
  const result = execFileSync(path.join(prefix, 'bin/aura'), ['--version'], { cwd: home, env, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.trim(), version);
  const require = createRequire(path.join(installed, 'package.json'));
  assert.match(execFileSync(require('@vscode/ripgrep').rgPath, ['--version'], { encoding: 'utf8' }), /ripgrep/);
  execFileSync(process.execPath, ['test', '--timeout', '120000', './test/smoke.test.mjs', './test/byok.test.mjs'], {
    cwd: root, env: { ...env, AURA_TEST_CLI: path.join(installed, 'cli.js') }, stdio: 'inherit', timeout: 240000,
  });
  if (process.env.AURA_VERIFY_REPORT_DIR) {
    mkdirSync(process.env.AURA_VERIFY_REPORT_DIR, { recursive: true });
    writeFileSync(path.join(process.env.AURA_VERIFY_REPORT_DIR, 'package-install.json'), JSON.stringify({
      status: 'PASS', version, revision, sha256, platform: process.platform, arch: process.arch, bun: process.versions.bun,
    }, null, 2) + '\n');
  }
  console.log(`Verified installation of ${path.basename(archive)} (${sha256}).`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
