import { describe, expect, it, vi } from 'vitest';
import type { TuiWorkspaceChangedFile } from '../../src/runtime/port.js';
import { TuiRuntimeAdapter } from '../../src/runtime/adapter.js';
import { stripAnsi, visibleWidth } from '../../src/tui/rendering/text.js';
import { TuiStatusLine } from '../../src/tui/shell/chrome.js';
import { TuiComposer, type TuiComposerState } from '../../src/tui/shell/composer.js';
import {
  renderTuiPaneFooter,
  renderTuiPaneHeader,
  TuiChangedFilesRow,
} from '../../src/tui/shell/single-pane.js';
import { tuiEditorTheme } from '../../src/tui/theme/runtime.js';
import type { TranscriptCell } from '../../src/tui/transcript/model.js';
import { TranscriptPresentationController } from '../../src/tui/transcript/presentation/state.js';
import { TranscriptView } from '../../src/tui/transcript/view.js';
import { Editor } from '../../src/tui/widgets/editor/editor.js';

const WIDTH = 80;
const plain = (lines: readonly string[]) => lines.map((line) => stripAnsi(line));
const press = (y: number) => ({ action: 'press', button: 'primary', x: 4, y }) as const;
const release = (y: number) => ({ action: 'release', button: 'primary', x: 4, y }) as const;

function cell(id: string, overrides: Partial<TranscriptCell>): TranscriptCell {
  return {
    id,
    kind: 'tool',
    content: '',
    status: 'succeeded',
    turnId: 'turn-1',
    createdAtMs: 1,
    updatedAtMs: 1,
    ...overrides,
  } as TranscriptCell;
}

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${index + 1}`).join('\n');
const bash = (id: string, command: string, detail: string) =>
  cell(id, { title: 'bash', content: JSON.stringify({ command }), detail });
const edit = cell('edit', {
  title: 'edit',
  content: JSON.stringify({ path: 'src/session.ts' }),
  structuredPreview: {
    state: 'applied',
    blocks: [
      {
        kind: 'diff',
        path: 'src/session.ts',
        diff: '-const ttl = 15;\n+const ttl = 30;',
        addedLines: 1,
        removedLines: 1,
        truncated: false,
      },
    ],
  },
} as Partial<TranscriptCell>);

function timeline(cells: TranscriptCell[], enabled = true) {
  const onStepToggle = vi.fn();
  const view = new TranscriptView(() => cells, {
    displayModes: new TranscriptPresentationController(),
    timeline: () => enabled,
    onStepToggle,
  });
  const render = () => plain(view.render(WIDTH));
  const click = (text: string) => {
    const row = render().findIndex((line) => line.includes(text));
    expect(row).toBeGreaterThanOrEqual(0);
    expect(view.handleMouse(press(row))).toBe(false);
    expect(view.handleMouse(release(row))).toBe(false);
  };
  return { view, render, click, onStepToggle };
}

describe('single-pane timeline', () => {
  const user = cell('user', { kind: 'user', content: 'Extend the timeout' });
  const reply = cell('reply', { kind: 'assistant', content: 'Done.' });

  it('sets steps as a table with one column of numbers and keeps every row inside the width', () => {
    const { render } = timeline([user, edit, bash('run', 'bun test', lines(12)), reply]);
    const rendered = render();
    const editRow = rendered.findIndex((line) => line.includes('src/session.ts'));

    expect(rendered.filter((line) => line.includes('Extend the timeout'))).toHaveLength(1);
    expect(rendered[1]).toBe(' ');
    expect(rendered[editRow]).toMatch(/^Edited {4}src\/session\.ts .*\+1 -1$/u);
    expect(rendered[editRow + 1]).toMatch(/^Ran {7}bun test .*12 lines$/u);
    expect(rendered[editRow]?.indexOf('+1')).toBe(rendered[editRow + 1]?.indexOf('12 lines'));
    expect(rendered.at(-1)).toMatch(/^Done\./u);
    for (const line of rendered) expect(visibleWidth(line)).toBeLessThanOrEqual(WIDTH);
  });

  it('opens one step in place and closes it again', () => {
    const { render, click, onStepToggle } = timeline([edit, bash('run', 'bun test', 'ok')]);
    const closed = render();
    click('src/session.ts');
    const open = render();
    expect(open.some((line) => /^│ .*const ttl = 30;/u.test(line))).toBe(true);
    expect(open).toHaveLength(closed.length + 2);
    expect(onStepToggle).toHaveBeenCalledTimes(1);
    click('src/session.ts');
    expect(render()).toEqual(closed);
  });

  it('shows the start of long output first and the rest on request', () => {
    const { render, click } = timeline([bash('run', 'bun test', lines(50))]);
    click('bun test');
    expect(render().join('\n')).not.toContain('line 50');
    click('more lines');
    expect(render().join('\n')).toContain('line 50');
    click('bun test');
    expect(render()).toHaveLength(1);
  });

  it('does not toggle a step when the press was the start of a text selection', () => {
    const { view, render } = timeline([edit]);
    const before = render();
    view.handleMouse(press(0));
    view.handleMouse({ action: 'drag', button: 'primary', x: 9, y: 0 });
    view.handleMouse(release(0));
    expect(render()).toEqual(before);
  });

  it('lets the global details toggle win over single steps', () => {
    const { view, render, click } = timeline([edit, bash('run', 'bun test', 'all good')]);
    click('src/session.ts');
    view.toggleDetailMode();
    expect(render().join('\n')).toContain('all good');
    view.toggleDetailMode();
    expect(render()).toHaveLength(2);
  });

  it('keeps steps closed to the mouse outside the single pane', () => {
    const { render, view } = timeline([edit, bash('run', 'bun test', 'ok')], false);
    const before = render();
    expect(before[0]).toMatch(/^ {2}Edited {4}src\/session\.ts/u);
    view.handleMouse(press(0));
    view.handleMouse(release(0));
    expect(render()).toEqual(before);
  });
});

describe('single-pane chrome', () => {
  const state = {
    version: '1.0.0',
    workspace: '/Users/dev/my-shop',
    runtimeStatus: 'ready' as const,
    sessionTitle: 'Extend the login timeout',
    permissionMode: 'auto' as const,
    model: 'acme/m1',
    effort: 'high',
    contextWindowTokens: 200_000,
    contextUsage: { usedTokens: 36_000 },
    workspaceGit: { isGitRepo: true, branch: 'fix/timeout', detached: false, isWorktree: false },
  };

  it('names the folder and the branch before the title', () => {
    const wide = stripAnsi(renderTuiPaneHeader(state, WIDTH));
    expect(wide).toMatch(/^ {2}my-shop {2}fix\/timeout +Extend the login timeout {2}$/u);
    expect(visibleWidth(wide)).toBe(WIDTH);
    const narrow = stripAnsi(renderTuiPaneHeader(state, 26));
    expect(narrow).toContain('my-shop  fix/timeout');
    expect(visibleWidth(narrow)).toBe(26);
  });

  it('strips terminal controls from names that come from the repository', () => {
    const header = renderTuiPaneHeader(
      { ...state, workspaceGit: { ...state.workspaceGit, branch: 'x\x1b]0;owned\x07y' } },
      WIDTH,
    );
    expect(header).not.toContain('\x1b]0;');
  });

  it('puts mode, model and context into the composer footer', () => {
    const footer = stripAnsi(renderTuiPaneFooter(state, 70));
    expect(footer).toMatch(/^Auto {2}m1 {2}high +82% left$/u);
    expect(footer).not.toContain('my-shop');
    expect(visibleWidth(footer)).toBe(70);
    expect(visibleWidth(renderTuiPaneFooter(state, 24))).toBeLessThanOrEqual(24);
    expect(stripAnsi(new TuiStatusLine(state).render(200).join(''))).toContain('my-shop');
  });

  it('lists changed files on click and hides the row on a clean tree', () => {
    let files: TuiWorkspaceChangedFile[] = [];
    const onToggle = vi.fn();
    const row = new TuiChangedFilesRow(() => files, onToggle);
    expect(row.render(WIDTH)).toEqual([]);
    files = [
      { path: 'src/a.ts', status: 'modified', additions: 1, deletions: 1 },
      { path: 'test/b\x1b[31m.ts', status: 'added', additions: 6, deletions: 0 },
    ];
    expect(plain(row.render(WIDTH))).toEqual(['▸ 2 files changed  +7 -1']);
    expect(row.handleMouse(press(0))).toBe(true);
    expect(onToggle).toHaveBeenCalledOnce();
    const open = plain(row.render(WIDTH));
    expect(open[0]).toMatch(/^▾ 2 files changed/u);
    expect(open[1]).toMatch(/^ {2}M {2}src\/a\.ts .*\+1 -1$/u);
    expect(open[2]).toMatch(/^ {2}A {2}test\/b\.ts .*\+6$/u);
    files = Array.from({ length: 30 }, (_, index) => ({
      path: `f${index}`, status: 'added' as const, additions: 1, deletions: 0,
    }));
    expect(plain(row.render(WIDTH)).at(-1)).toMatch(/… 22 more files/u);
  });

  it('draws the composer as a box with the footer inside', () => {
    const editor = {
      render: (width: number) => ['─'.repeat(width), ' hello', '─'.repeat(width), 'suggestion'],
      invalidate: () => undefined,
    };
    const composerState: TuiComposerState = { mode: 'message', surface: 'conversation' };
    let boxed = true;
    const composer = new TuiComposer(editor, composerState, {
      boxFooter: () => (boxed ? 'auto  m1' : undefined),
      showTips: false,
    });
    const box = plain(composer.render(40));
    expect(box).toEqual([
      `╭─ Ask Aura Code to do anything ${'─'.repeat(7)}╮`,
      `│${' hello'.padEnd(38)}│`,
      `│ ${'auto  m1'.padEnd(36)} │`,
      `╰${'─'.repeat(38)}╯`,
      ' suggestion',
    ]);
    composer.setState({ ...composerState, hint: 'Press Ctrl+C again to exit' });
    expect(plain(composer.render(40))[0]).toMatch(/^╭─ Press Ctrl\+C again to exit ─+╮$/u);
    boxed = false;
    expect(plain(composer.render(40)).some((line) => line.includes('╭'))).toBe(false);
  });

  // An input method shows its unfinished text at the cursor without telling the app,
  // so a hint on that row would stay next to a half-typed Korean or Japanese character.
  it.each<[string, Partial<TuiComposerState>, RegExp]>([
    ['the default hint', {}, /^╭─ Ask Aura Code to do anything ─+╮$/u],
    ['a side question', { placeholder: 'Ask a side…' }, /^╭─ Ask a side… ─+╮$/u],
    [
      'a suggestion',
      { placeholder: 'Run the tests', promptSuggestion: 'Run the tests' },
      /^╭─ Run the tests · Tab accept ─+╮$/u,
    ],
    [
      'a long suggestion',
      { placeholder: 'Run it '.repeat(20), promptSuggestion: 'Run it '.repeat(20) },
      /^╭─ Run it .*… · Tab accept ─*╮$/u,
    ],
    ['the welcome hint', { surface: 'welcome' }, /^╭─ Start · @ file or Plugin/u],
  ])('keeps the cursor row empty and puts %s on the border', (_name, overrides, edge) => {
    const editor = new Editor(
      { terminal: { rows: 24 }, requestRender: () => undefined },
      tuiEditorTheme,
      { paddingX: 1, placeholder: 'Ask Aura Code to do anything' },
    );
    const composer = new TuiComposer(
      editor,
      { mode: 'message', surface: 'conversation', ...overrides },
      { boxFooter: () => 'auto  m1', showTips: false },
    );
    const box = plain(composer.render(60));
    expect(box[0]).toMatch(edge);
    expect(box[1]).toBe(`│${' '.repeat(58)}│`);
    expect(box.every((line) => visibleWidth(line) === 60)).toBe(true);
  });
});

it('merges staged and unstaged entries of the same file', async () => {
  const change = { path: 'a.ts', status: 'modified', additions: 1, deletions: 2 };
  const adapter = new TuiRuntimeAdapter({
    getWorkspaceChanges: vi.fn(async () => ({
      files: [
        { ...change, changeScope: 'staged' },
        { ...change, changeScope: 'unstaged' },
        { path: 'new.ts', status: 'added', additions: 3, deletions: 0 },
        { path: 'new.ts', status: 'modified', additions: 1, deletions: 0 },
        { path: 7 },
      ],
    })),
  } as never);
  await expect(adapter.getWorkspaceChanges('/workspace')).resolves.toEqual([
    { path: 'a.ts', status: 'modified', additions: 2, deletions: 4 },
    { path: 'new.ts', status: 'added', additions: 4, deletions: 0 },
  ]);
});
