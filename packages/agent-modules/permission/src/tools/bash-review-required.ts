/**
 * Forms of fast-allowed commands that still need a review.
 *
 * Step 9 allows a command by its first word. Some of those words also upload data to a third
 * party (`git push`, `gh gist create`) or run a program written inside the command itself
 * (`find -exec`, `git -c alias.x=!cmd`, `npx <package>`), so the first word says too little.
 *
 * This keeps direct one-line forms out of the fast path. It is not a sandbox: a script in the
 * workspace is still allowed, and what that script does is not inspected here.
 */

import { locateFirstWord, type FirstWordShell } from './bash-fast-allow.js';
import { isSafeFind } from './safe-command.js';

export function fastAllowNeedsReview(command: string, shell?: FirstWordShell): boolean {
  const located = locateFirstWord(command, shell);
  if (!located) return true;
  const { word, tokens, index, assignments } = located;
  const args = tokens.slice(index + 1);
  const exported = word === 'export' ? args : [];
  if ([...assignments, ...exported].some(assignmentChangesWhatRuns)) return true;
  return RULES.get(word)?.(args) ?? false;
}

type Rule = (args: readonly string[]) => boolean;

// ---------------------------------------------------------------------------
// Environment assignments
// ---------------------------------------------------------------------------

/** Variables that make an otherwise harmless program load code, run a helper or change host. */
const CODE_LOADING_VARIABLE =
  /^(?:LD_|DYLD_|GIT_|GH_|GLAB_|GITLAB_|NPM_CONFIG_|PIP_|UV_|CARGO_|RUSTC|GOFLAGS$|GOPROXY$|BUN_|LESS|TAR_OPTIONS$|MAKEFLAGS$|RIPGREP_CONFIG_PATH$|BASH_ENV$|ENV$|IFS$|PATH$|NODE_OPTIONS$|PYTHONSTARTUP$|PERL5|RUBYOPT$|(?:[A-Z_]*)(?:PAGER|EDITOR|PROXY)$)/i;
const HARMLESS_VARIABLE = /^GIT_(?:AUTHOR|COMMITTER)_(?:NAME|EMAIL|DATE)$/;
const HARMLESS_VALUE = /^(?:cat|true|:|0|1|--max-old-space-size=\d+)?$/;

function assignmentChangesWhatRuns(token: string): boolean {
  const separator = token.indexOf('=');
  if (separator < 1) return false;
  const name = token.slice(0, separator);
  return (
    CODE_LOADING_VARIABLE.test(name) &&
    !HARMLESS_VARIABLE.test(name) &&
    !HARMLESS_VALUE.test(token.slice(separator + 1))
  );
}

// ---------------------------------------------------------------------------
// Option matching
// ---------------------------------------------------------------------------

/**
 * True when an argument is one of the listed options. GNU tools and git accept any unambiguous
 * prefix of a long option, so `--exe` matches `exec`. `short` letters also match in a cluster.
 */
function hasOption(args: readonly string[], long: readonly string[], short = ''): boolean {
  const cluster = short ? new RegExp(`^-[A-Za-z]*[${short}]`) : undefined;
  return args.some((arg) => {
    if (!arg.startsWith('--')) return cluster?.test(arg) ?? false;
    const name = arg.slice(2).split('=', 1)[0] ?? '';
    return name.length > 0 && long.some((option) => option.startsWith(name));
  });
}

const options =
  (long: readonly string[], short = ''): Rule =>
  (args) =>
    hasOption(args, long, short);

const mentionsUrl = (args: readonly string[]): boolean => args.some((arg) => arg.includes('://'));

/** Positional arguments, skipping options and the values of `valued` options. */
function positionals(args: readonly string[], valued: ReadonlySet<string>): string[] {
  const result: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? '';
    if (valued.has(arg)) i++;
    else if (!arg.startsWith('-')) result.push(arg);
  }
  return result;
}

// ---------------------------------------------------------------------------
// git
// ---------------------------------------------------------------------------

const GIT_VALUED_GLOBALS = new Set(['-C', '-c']);
/** `--git-dir` and friends point git at a configuration that can define commands to run. */
const GIT_REVIEWED_GLOBALS = ['config-env', 'exec-path', 'git-dir', 'work-tree', 'super-prefix'];
const GIT_SAFE_CONFIG =
  /^(?:user\.(?:name|email)|color\.[\w.]+|column\.ui|core\.(?:quotepath|autocrlf|eol|safecrlf|longpaths)|core\.pager=cat$|init\.defaultbranch|advice\.\w+|(?:commit|tag)\.gpgsign|diff\.(?:renames|algorithm)|pull\.rebase|merge\.conflictstyle)(?:=|$)/i;
/** Work on the local repository. Everything else (`push`, `clone`, `send-email`, …) is reviewed. */
const GIT_LOCAL_SUBCOMMANDS = new Set(
  (
    'add am annotate apply archive blame branch cat-file check-ignore checkout cherry cherry-pick ' +
    'commit count-objects describe diff diff-files diff-index diff-tree for-each-ref format-patch ' +
    'fsck gc grep hash-object help init log ls-files ls-tree merge merge-base merge-tree mv name-rev ' +
    'notes range-diff read-tree rebase reflog reset restore rev-list rev-parse revert rm shortlog ' +
    'show show-branch show-ref sparse-checkout stash status switch symbolic-ref tag update-index ' +
    'var version whatchanged worktree write-tree'
  ).split(' '),
);

function gitNeedsReview(args: readonly string[]): boolean {
  let i = 0;
  for (; i < args.length && args[i]?.startsWith('-'); i++) {
    const arg = args[i] ?? '';
    if (arg === '-c' && !GIT_SAFE_CONFIG.test(args[i + 1] ?? '')) return true;
    if (/^-c./.test(arg) && !GIT_SAFE_CONFIG.test(arg.slice(2))) return true;
    if (hasOption([arg], GIT_REVIEWED_GLOBALS)) return true;
    if (GIT_VALUED_GLOBALS.has(arg)) i++;
  }
  const subcommand = args[i];
  // Bare `git` can receive its subcommand from `xargs`; `git --version` cannot.
  if (subcommand === undefined) return args.length === 0;
  const rest = args.slice(i + 1);
  if (hasOption(rest, ['output', 'ext-diff', 'textconv', 'exec', 'upload-pack', 'remote'])) {
    return true;
  }
  switch (subcommand) {
    case 'fetch':
    case 'pull':
      return rest.some((arg) => /:\/\/|::|@|^[^/]+:\//.test(arg));
    case 'remote':
      return !['-v', '--verbose', 'show', 'get-url', undefined].includes(rest[0]);
    case 'submodule':
      return rest[0] !== 'status';
    case 'config':
      return gitConfigNeedsReview(rest);
    case 'rebase':
      return hasOption(rest, [], 'x');
    case 'grep':
      return hasOption(rest, ['open-files-in-pager'], 'O');
    default:
      return !GIT_LOCAL_SUBCOMMANDS.has(subcommand);
  }
}

function gitConfigNeedsReview(args: readonly string[]): boolean {
  if (args.some((arg) => /^(?:--get(?:-all|-regexp|-urlmatch)?|--list|-l|get|list)$/.test(arg))) {
    return false;
  }
  const [first, second] = args.filter((arg) => !arg.startsWith('-') && arg !== 'set');
  // One positional reads the key; two write it.
  return second !== undefined && !GIT_SAFE_CONFIG.test(first ?? '');
}

// ---------------------------------------------------------------------------
// gh / glab
// ---------------------------------------------------------------------------

const FORGE_GROUPS = new Set(
  (
    'pr mr issue run workflow release repo label ruleset cache gist snippet project variable secret ' +
    'extension alias org ci pipeline job milestone'
  ).split(' '),
);
const FORGE_READ_VERBS = new Set(
  'view list ls status diff checks watch checkout download trace verify'.split(' '),
);

/** Reading from the forge is allowed; anything that creates, edits or uploads is reviewed. */
function forgeNeedsReview(args: readonly string[]): boolean {
  if (args.length > 0 && args.every((arg) => /^(?:--version|--help|-h|help|version)$/.test(arg))) {
    return false;
  }
  if (hasOption(args, ['hostname', 'show-token'])) return true;
  const [group = '', verb = ''] = args;
  if (group === 'search' || group === 'status') return false;
  if (group === 'auth') return verb !== 'status' || hasOption(args, [], 't');
  if (group === 'api') {
    return mentionsUrl(args) || hasOption(args, ['method', 'field', 'raw-field', 'input'], 'XfF');
  }
  return !FORGE_GROUPS.has(group) || !(FORGE_READ_VERBS.has(verb) || verb === '--help');
}

// ---------------------------------------------------------------------------
// Package managers
// ---------------------------------------------------------------------------

/** Well-known project tools that `npx <tool>` normally finds in `node_modules/.bin`. */
const PROJECT_TOOLS = new Set(['tsc', 'jest', 'vitest', 'mocha', 'eslint', 'prettier']);
/** Programs a package manager's `run` / `exec` would start from PATH. */
const RAW_PROGRAMS =
  /^(?:curl|wget|nc|ncat|ssh|scp|rsync|sh|bash|zsh|dash|env|eval|osascript|node|deno|bun|ruby|perl|php|python[\d.]*)$/;
const PACKAGE_VALUED_OPTIONS = new Set(
  (
    '-r --requirement -c --constraint -e --editable -t --target --prefix -w --workspace --filter ' +
    '-F --dir -C --cwd --python -p --group --extra --manifest-path --features'
  ).split(' '),
);
const PACKAGE_INSTALL = new Set(['install', 'i', 'add', 'download', 'in', 'isntall']);
const PACKAGE_RUN = new Set(['exec', 'x', 'dlx']);
const PACKAGE_REVIEWED = new Set(
  (
    'create init innit login logout adduser token owner access dist-tag deprecate unpublish publish ' +
    'hook org team profile star set global npm source self yank tool'
  ).split(' '),
);

/**
 * Running a package, naming a new one to install, using an explicit address and changing the
 * account or registry are reviewed. Installing what the project already declares is not.
 */
function packageManagerNeedsReview(args: readonly string[]): boolean {
  if (args.length === 0) return false;
  if (mentionsUrl(args) || hasOption(args, ['registry', 'index-url', 'find-links'])) return true;
  const words = positionals(args, PACKAGE_VALUED_OPTIONS);
  if (words[0] === 'pip') words.shift(); // `uv pip install`
  const [subcommand, target] = words;
  if (subcommand === undefined) return false;
  if (PACKAGE_RUN.has(subcommand)) {
    return !PROJECT_TOOLS.has(args[args.indexOf(subcommand) + 1] ?? '');
  }
  if ([subcommand, target].some((word) => word !== undefined && RAW_PROGRAMS.test(word))) {
    return true;
  }
  if (PACKAGE_INSTALL.has(subcommand)) {
    return words.slice(1).some((word) => !/^[./~]/.test(word));
  }
  if (subcommand === 'init') return target !== undefined;
  if (subcommand === 'config') return target !== 'get' && target !== 'list';
  return PACKAGE_REVIEWED.has(subcommand);
}

// ---------------------------------------------------------------------------
// Other tools
// ---------------------------------------------------------------------------

const SED_FLAGGED_SUBSTITUTION =
  /s([^\w\s\\])(?:\\[\s\S]|(?!\1)[\s\S])*\1(?:\\[\s\S]|(?!\1)[\s\S])*\1[gpiIM\d]*[ew]/;
const SED_COMMAND = /(?:^|[;{}\n])\s*(?:[\d$,~+!\s]|\/(?:\\.|[^/\\])*\/)*[eEwW](?:\s|$)/;
const SQLITE_READ_DOT_COMMAND =
  /^(?:tables|schema|fullschema|dump|mode|headers?|width|index(?:es)?|databases|timeout|nullvalue|separator|quit|exit)\b/;

function sqliteNeedsReview(args: readonly string[]): boolean {
  return args.some(
    (arg) =>
      /\b(?:load_extension|edit|writefile)\s*\(/i.test(arg) ||
      arg
        .split('\n')
        .map((line) => line.trim())
        .some((line) => /^\.[a-z]/.test(line) && !SQLITE_READ_DOT_COMMAND.test(line.slice(1))),
  );
}

function tarNeedsReview(args: readonly string[]): boolean {
  // The first word may be an option cluster without a dash: `tar xIf`.
  const cluster = /^[A-Za-z]+$/.test(args[0] ?? '') ? [`-${args[0]}`] : [];
  return (
    hasOption(
      [...cluster, ...args],
      [
        'checkpoint-action',
        'to-command',
        'use-compress-program',
        'rsh-command',
        'rmt-command',
        'info-script',
        'new-volume-script',
      ],
      'IF',
    ) || args.some((arg) => /^(?:--file=)?[^-/\s][^/\s]*:/.test(arg)) // `host:archive`
  );
}

function goNeedsReview(args: readonly string[]): boolean {
  return (
    args.some((arg) => /^--?(?:exec|toolexec|vettool)(?:=|$)/.test(arg)) ||
    (args[0] === 'run' && args.some((arg) => arg.includes('@'))) ||
    (args[0] === 'env' && args.includes('-w'))
  );
}

const RULES: ReadonlyMap<string, Rule> = new Map<string, Rule>([
  ['git', gitNeedsReview],
  ['gh', forgeNeedsReview],
  ['glab', forgeNeedsReview],
  ['npx', (args) => !PROJECT_TOOLS.has(args[0] ?? '')],
  ['npm', packageManagerNeedsReview],
  ['pnpm', packageManagerNeedsReview],
  ['yarn', packageManagerNeedsReview],
  ['pip', packageManagerNeedsReview],
  ['pip3', packageManagerNeedsReview],
  ['uv', packageManagerNeedsReview],
  ['poetry', packageManagerNeedsReview],
  [
    'bun',
    (args) => hasOption(args, ['eval', 'print'], 'ep') || packageManagerNeedsReview(args),
  ],
  ['cargo', (args) => hasOption(args, ['config']) || packageManagerNeedsReview(args)],
  ['go', goNeedsReview],
  ['make', (args) => hasOption(args, ['eval']) || args.some((arg) => arg.startsWith('SHELL='))],
  ['gcc', (args) => args.some((arg) => /^-(?:wrapper|fplugin)/.test(arg))],
  ['g++', (args) => args.some((arg) => /^-(?:wrapper|fplugin)/.test(arg))],
  ['find', (args) => !isSafeFind(args)],
  ['fd', options(['exec', 'exec-batch'], 'xX')],
  ['rg', options(['pre', 'hostname-bin'])],
  ['sort', options(['output', 'compress-program'], 'o')],
  ['tar', tarNeedsReview],
  ['zip', (args) => hasOption(args, ['unzip-command']) || args.some((arg) => /^-\w*TT/.test(arg))],
  ['less', (args) => args.some((arg) => arg.startsWith('+'))],
  ['more', (args) => args.some((arg) => arg.startsWith('+'))],
  ['sed', (args) => args.some((arg) => SED_FLAGGED_SUBSTITUTION.test(arg) || SED_COMMAND.test(arg))],
  ['sqlite3', sqliteNeedsReview],
  ['pandoc', (args) => mentionsUrl(args) || hasOption(args, ['filter', 'lua-filter'], 'FL')],
]);
