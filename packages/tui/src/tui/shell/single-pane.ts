/**
 * Rows that exist only in the single-pane fullscreen layout: the header with
 * the folder and branch, the changed-files row, and the composer footer.
 */
import type { TuiWorkspaceChangedFile } from '../../runtime/port.js';
import type { TuiMouseEvent } from '../engine/public.js';
import type { Component } from '../rendering/component.js';
import { sanitizeTerminalText } from '../rendering/terminal-text.js';
import { truncateToWidth, visibleWidth } from '../rendering/text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';
import { paintTuiSurface } from '../theme/surface.js';
import { renderLineCounts } from '../transcript/timeline.js';
import { renderTuiStatusItems } from './chrome.js';
import type { TuiShellState } from './contracts.js';
import type { TuiStatusLineItem } from './status-line-items.js';

const EDGE = '  ';
const MIN_TITLE_WIDTH = 8;
const MAX_LISTED_FILES = 8;
const FOOTER_ITEMS: readonly TuiStatusLineItem[] = [
  'plan-mode',
  'approval-mode',
  'model-with-reasoning',
  'subagent',
  'review-link',
];
const FOOTER_CONTEXT_ITEMS: readonly TuiStatusLineItem[] = ['context-window', 'context-remaining'];

export function renderTuiPaneHeader(state: TuiShellState, width: number): string {
  const available = Math.max(0, width - EDGE.length * 2);
  const folder = state.workspace.split(/[\\/]/u).filter(Boolean).at(-1) ?? state.workspace;
  const git = state.workspaceGit;
  const branch = git?.isGitRepo ? (git.detached ? 'detached' : git.branch || 'unborn') : '';
  const left = truncateToWidth(
    [
      chalk.bold.hex(colors.text)(singleLine(folder)),
      branch ? chalk.hex(colors.accent)(singleLine(branch)) : '',
      git?.isWorktree ? chalk.hex(colors.muted)('worktree') : '',
    ]
      .filter(Boolean)
      .join(EDGE),
    available,
    '…',
  );
  const title = singleLine(state.sessionTitle ?? '');
  const titleWidth = available - visibleWidth(left) - EDGE.length;
  const right =
    title && title.toLocaleLowerCase() !== 'new session' && titleWidth >= MIN_TITLE_WIDTH
      ? chalk.hex(colors.muted)(truncateToWidth(title, titleWidth, '…'))
      : '';
  return paintTuiSurface(
    truncateToWidth(`${EDGE}${justify(left, right, available)}${EDGE}`, width, ''),
    width,
  );
}

/** Mode, model and context, which the default status line shows in the other layouts. */
export function renderTuiPaneFooter(state: TuiShellState, width: number): string {
  const context = renderTuiStatusItems(FOOTER_CONTEXT_ITEMS, state, width, EDGE);
  const items = renderTuiStatusItems(
    FOOTER_ITEMS,
    state,
    context ? width - visibleWidth(context) - EDGE.length : width,
    EDGE,
  );
  return items ? justify(items, context, width) : context;
}

export class TuiChangedFilesRow implements Component {
  private open = false;

  constructor(
    private readonly files: () => readonly TuiWorkspaceChangedFile[],
    private readonly onToggle: () => void,
  ) {}

  render(width: number): string[] {
    const files = this.files();
    if (files.length === 0) return [];
    const total = { additions: 0, deletions: 0 };
    for (const file of files) {
      total.additions += file.additions;
      total.deletions += file.deletions;
    }
    const heading = `${chalk.hex(colors.dim)(this.open ? '▾' : '▸')} ${chalk.hex(colors.muted)(
      `${files.length} ${files.length === 1 ? 'file' : 'files'} changed`,
    )}${EDGE}${renderLineCounts(total)}`;
    if (!this.open) return [truncateToWidth(heading, width, '…')];
    const hidden = files.length - MAX_LISTED_FILES;
    return [
      heading,
      ...files.slice(0, MAX_LISTED_FILES).map((file) => {
        const counts = renderLineCounts(file);
        const name = truncateToWidth(
          `${EDGE}${renderFileStatus(file.status)}${EDGE}${chalk.hex(colors.text)(singleLine(file.path))}`,
          Math.max(0, width - visibleWidth(counts) - EDGE.length),
          '…',
        );
        return justify(name, counts, width);
      }),
      ...(hidden > 0
        ? [chalk.hex(colors.muted)(`${EDGE}… ${hidden} more ${hidden === 1 ? 'file' : 'files'}`)]
        : []),
    ].map((line) => truncateToWidth(line, width, '…'));
  }

  handleMouse(event: TuiMouseEvent): boolean {
    if (event.y !== 0 || event.action !== 'press' || event.button !== 'primary') return false;
    this.open = !this.open;
    this.onToggle();
    return true;
  }

  invalidate(): void {}
}

function renderFileStatus(status: TuiWorkspaceChangedFile['status']): string {
  if (status === 'added') return chalk.hex(colors.success)('A');
  if (status === 'deleted') return chalk.hex(colors.error)('D');
  return chalk.hex(colors.warning)('M');
}

/** Names come from the repository and may hold control characters or line breaks. */
function singleLine(value: string): string {
  return sanitizeTerminalText(value).replace(/[\r\n\t]+/gu, ' ').trim();
}

function justify(left: string, right: string, width: number): string {
  return `${left}${' '.repeat(Math.max(0, width - visibleWidth(left) - visibleWidth(right)))}${right}`;
}
