import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalWorkspaceGitFacade } from '../../src/files/api.js';

const facade = createLocalWorkspaceGitFacade({ read: () => undefined });

// Reading the changes happens without a user action, so nothing the repository
// configures may run. POSIX hook scripts stand in for any planted command.
describe.skipIf(process.platform === 'win32')('passive workspace changes', () => {
  let root: string;
  let marker: string;
  let script: string;
  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args],
      { cwd, stdio: 'pipe' },
    );
  const createRepository = (dir: string) => {
    git(root, 'init', '-q', dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'init');
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'aura-git-changes-'));
    marker = join(root, 'RAN');
    script = join(root, 'planted.sh');
    writeFileSync(script, `#!/bin/sh\ntouch '${marker}'\ncat 2>/dev/null\n`);
    chmodSync(script, 0o755);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('reports tracked and untracked files with line counts', async () => {
    const repo = join(root, 'repo');
    createRepository(repo);
    writeFileSync(join(repo, 'a.txt'), 'two\nthree\n');
    writeFileSync(join(repo, 'b.txt'), 'new\n');
    await expect(facade.getChanges(repo)).resolves.toMatchObject({
      files: [
        { path: 'a.txt', status: 'modified', additions: 2, deletions: 1 },
        { path: 'b.txt', status: 'added', additions: 1, deletions: 0 },
      ],
    });
  });

  it('does not run a configured fsmonitor or an index hook', async () => {
    const repo = join(root, 'repo');
    createRepository(repo);
    git(repo, 'config', 'core.fsmonitor', script);
    git(repo, 'config', 'core.hooksPath', root);
    writeFileSync(join(root, 'post-index-change'), `#!/bin/sh\ntouch '${marker}'\n`);
    chmodSync(join(root, 'post-index-change'), 0o755);
    // Git 2.54 and later also reads hooks from the config itself.
    git(repo, 'config', 'hook.x.event', 'post-index-change');
    git(repo, 'config', 'hook.x.command', `touch '${marker}'`);
    writeFileSync(join(repo, 'b.txt'), 'new\n');
    // An unchanged file with another timestamp is what makes Git refresh the index.
    utimesSync(join(repo, 'a.txt'), 1_600_000_000, 1_600_000_000);
    await expect(facade.getChanges(repo)).resolves.toMatchObject({ files: [{ path: 'b.txt' }] });
    expect(existsSync(marker)).toBe(false);
  });

  it.each([
    ['repository config', (repo: string) => git(repo, 'config', 'filter.x.clean', script)],
    [
      'an included file',
      (repo: string) => {
        writeFileSync(join(repo, '.git', 'extra'), `[filter "x"]\n\tclean = ${script}\n`);
        git(repo, 'config', 'include.path', 'extra');
      },
    ],
  ])('skips repositories that bring their own content filter through %s', async (_name, plant) => {
    const repo = join(root, 'repo');
    createRepository(repo);
    plant(repo);
    writeFileSync(join(repo, '.gitattributes'), '* filter=x\n');
    writeFileSync(join(repo, 'a.txt'), 'two\n');
    await expect(facade.getChanges(repo)).resolves.toMatchObject({ files: [] });
    expect(existsSync(marker)).toBe(false);
  });

  it('skips partial clones, whose missing objects would be fetched', async () => {
    const repo = join(root, 'repo');
    createRepository(repo);
    git(repo, 'config', 'remote.origin.promisor', 'true');
    writeFileSync(join(repo, 'a.txt'), 'two\n');
    await expect(facade.getChanges(repo)).resolves.toMatchObject({ files: [] });
  });

  it('does not enter submodules, which carry their own config', async () => {
    const repo = join(root, 'repo');
    const library = join(root, 'library');
    createRepository(repo);
    createRepository(library);
    git(repo, '-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', library, 'lib');
    git(repo, 'commit', '-qm', 'add library');
    git(join(repo, 'lib'), 'config', 'core.fsmonitor', script);
    git(join(repo, 'lib'), 'config', 'filter.x.clean', script);
    git(repo, 'config', 'submodule.lib.ignore', 'none');
    writeFileSync(join(repo, 'lib', '.gitattributes'), '* filter=x\n');
    writeFileSync(join(repo, 'lib', 'a.txt'), 'two\n');
    rmSync(marker, { force: true });
    await facade.getChanges(repo);
    expect(existsSync(marker)).toBe(false);
  });
});
