/** Opened steps and change counts of the single-pane layout. */
import { sliceByColumn, truncateToWidth } from '../rendering/text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';
import { paintTuiSurface } from '../theme/surface.js';
import type { TranscriptCell } from './model.js';

/** Body rows of an opened step before the rest waits behind a "more lines" row. */
const STEP_BODY_LIMIT = 30;
/** Indent of step headers, and the least indent before step bodies. */
const INDENT_WIDTH = 2;
/** `│ ` before a body row. */
const RAIL_WIDTH = 2;
const RIGHT_MARGIN = 2;

function renderTimelineRail(): string {
  return chalk.hex(colors.line)('│');
}

/** Row of a rendered step that reveals the rest of its body, if it has one. */
export function timelineMoreRow(renderedRows: number, showAll: boolean): number | undefined {
  return !showAll && renderedRows > STEP_BODY_LIMIT + 1 ? renderedRows - 1 : undefined;
}

export function renderTimelineStep(
  rows: readonly string[],
  width: number,
  options: { readonly open: boolean; readonly limited: boolean },
): string[] {
  const [first, ...body] = rows;
  if (first === undefined) return [];
  let header = sliceByColumn(first, INDENT_WIDTH, width);
  if (!options.open) header = header.replaceAll('\x1b[1m', '');
  const bodyWidth = Math.max(1, width - RAIL_WIDTH - RIGHT_MARGIN);
  const hidden = options.limited ? body.length - STEP_BODY_LIMIT : 0;
  const visible = hidden > 0 ? body.slice(0, STEP_BODY_LIMIT) : body;
  const lines = visible.map((line) => sliceByColumn(line, INDENT_WIDTH, bodyWidth, true));
  if (hidden > 0) {
    lines.push(
      chalk.hex(colors.accent)(
        truncateToWidth(
          `  … ${hidden} more ${hidden === 1 ? 'line' : 'lines'} · click to show all`,
          bodyWidth,
          '…',
        ),
      ),
    );
  }
  return [
    header,
    ...lines.map((line) => `${renderTimelineRail()} ${paintTuiSurface(line, bodyWidth)}`),
  ];
}

/** Added and removed line counts in the diff colors, such as `+7 -2`. */
export function renderLineCounts(counts: {
  readonly additions: number;
  readonly deletions: number;
}): string {
  return [
    counts.additions > 0 ? chalk.hex(colors.success)(`+${counts.additions}`) : '',
    counts.deletions > 0 ? chalk.hex(colors.error)(`-${counts.deletions}`) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Line counts of a file change, or `undefined` when the step changed no text. */
export function timelineChangeCounts(
  cell: TranscriptCell,
): { additions: number; deletions: number } | undefined {
  let counts: { additions: number; deletions: number } | undefined;
  for (const block of cell.structuredPreview?.blocks ?? []) {
    if (block.kind === 'summary') continue;
    counts ??= { additions: 0, deletions: 0 };
    counts.additions += block.kind === 'diff' ? block.addedLines : block.lineCount;
    counts.deletions += block.kind === 'diff' ? block.removedLines : 0;
  }
  return counts;
}
