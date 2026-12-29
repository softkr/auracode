/** Lays out execution steps as a quiet table: what was done, to what, and the numbers. */
import { sliceByColumn, stripAnsi, truncateToWidth, visibleWidth } from '../rendering/text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';

const INDENT = 2;
const VERB_WIDTH = 10;
/** Usual target column: numbers stay near their text, and only a longer target moves them. */
const TARGET_WIDTH = 62;
/** Room every row keeps for numbers, so their column does not move from row to row. */
const NOTE_WIDTH = 14;
const GAP = 2;
/** Below this the columns are too narrow to read; the parts then follow each other. */
const MIN_TARGET_WIDTH = 20;

/** Column where the target starts, for rows that continue below a step. */
export const STEP_TARGET_COLUMN = INDENT + VERB_WIDTH;

export interface TranscriptStepRow {
  /** Unstyled; everything after the first word joins the target column. */
  readonly action: string;
  readonly color: string;
  readonly bold?: boolean;
  /** Styled text for the middle column. */
  readonly target?: string;
  /** Styled numbers or outcome. */
  readonly note?: string;
  readonly indent?: number;
}

export function renderStepRow(row: TranscriptStepRow, width: number): string {
  const [verb = '', ...objectWords] = row.action.split(' ');
  const object = objectWords.join(' ');
  const indent = ' '.repeat(row.indent ?? INDENT);
  const paintVerb = row.bold ? chalk.bold.hex(row.color) : chalk.hex(row.color);
  const lead = `${indent}${paintVerb(verb)}${' '.repeat(Math.max(1, VERB_WIDTH - visibleWidth(verb)))}`;
  const target = [object ? chalk.hex(colors.text)(object) : '', row.target ?? '']
    .filter(Boolean)
    .join('  ');
  const note = row.note ?? '';
  const ellipsis = chalk.hex(colors.muted)('…');
  const room = Math.max(0, width - visibleWidth(lead));
  if (!note) return truncateToWidth(`${lead}${target}`, Math.max(0, width), ellipsis).trimEnd();

  const noteWidth = visibleWidth(note);
  // A deeper indent or a long verb takes from the target, so the numbers stay in one column.
  const usual = TARGET_WIDTH - (visibleWidth(lead) - STEP_TARGET_COLUMN);
  const column = Math.min(
    Math.max(usual, visibleWidth(target)),
    room - GAP - Math.max(NOTE_WIDTH, noteWidth),
  );
  if (column < MIN_TARGET_WIDTH) {
    // The outcome matters more than the end of a long target, so the target gives way first.
    const fitted = truncateToWidth(target, Math.max(0, room - GAP - noteWidth), ellipsis);
    const joined = target ? `${lead}${fitted}${' '.repeat(GAP)}${note}` : `${lead}${note}`;
    return truncateToWidth(joined, Math.max(0, width), ellipsis);
  }
  const fitted = truncateToWidth(target, column, ellipsis);
  return `${lead}${fitted}${' '.repeat(column - visibleWidth(fitted) + GAP)}${note}`;
}

export function joinStepNotes(...notes: readonly (string | undefined)[]): string {
  return notes.filter(Boolean).join('  ');
}

const NOTE_PATTERN = / · (?:(\d+|no) (?:output )?(lines?|match(?:es)?|files?|output))$/u;

/** Splits `path · 48 lines` into the target and its count. */
export function splitStepNote(summary: string): { subject: string; note: string } {
  const match = NOTE_PATTERN.exec(summary);
  return match
    ? { subject: summary.slice(0, match.index), note: `${match[1]} ${match[2]}` }
    : { subject: summary, note: '' };
}

export interface OpenedTables {
  readonly lines: readonly string[];
  /** Indexes of the source lines that are gone, in order. */
  readonly removed: readonly number[];
}

/**
 * The Markdown engine boxes every table cell. This keeps the columns and one rule under the
 * heading. Rows that wrap keep a rule between them, because nothing else would separate them.
 */
export function openMarkdownTables(source: readonly string[]): OpenedTables {
  const lines: string[] = [];
  const removed: number[] = [];
  let index = 0;
  while (index < source.length) {
    const top = stripAnsi(source[index] ?? '').trimEnd();
    const end = /^┌─[─┬]*┐$/u.test(top) ? tableEnd(source, index, top.length) : -1;
    if (end < 0) {
      lines.push(source[index] ?? '');
      index += 1;
      continue;
    }
    const cells = columnRanges(top);
    const rule = chalk.hex(colors.line)('─'.repeat(Math.max(1, top.length - 4)));
    const separators: number[] = [];
    for (let row = index + 1; row < end; row += 1) {
      if (stripAnsi(source[row] ?? '').startsWith('├')) separators.push(row);
    }
    const wrapped = separators.some((row, at) => (separators[at + 1] ?? end) - row > 2);
    for (let row = index; row <= end; row += 1) {
      const isSeparator = separators.includes(row);
      if (row === index || row === end || (isSeparator && !wrapped && row !== separators[0])) {
        removed.push(row);
      } else if (isSeparator) {
        lines.push(rule);
      } else {
        const line = source[row] ?? '';
        lines.push(cells.map((cell) => sliceCell(line, cell)).join('   '));
      }
    }
    index = end + 1;
  }
  return { lines, removed };
}

/**
 * Slicing drops a color that opens exactly at the first column, so the cut starts on the space
 * before the cell and that space is taken off again.
 */
function sliceCell(line: string, cell: { start: number; width: number }): string {
  return sliceByColumn(line, cell.start - 1, cell.width + 1, true).replace(' ', '');
}

function tableEnd(source: readonly string[], start: number, width: number): number {
  for (let row = start + 1; row < source.length; row += 1) {
    const plain = stripAnsi(source[row] ?? '').trimEnd();
    if (/^└─[─┴]*┘$/u.test(plain)) return plain.length === width ? row : -1;
    if (!plain.startsWith('│') && !plain.startsWith('├')) return -1;
  }
  return -1;
}

/** Text columns between the `┬` marks, without the space on either side. */
function columnRanges(top: string): readonly { start: number; width: number }[] {
  const marks = [...top].flatMap((mark, at) => ('┌┬┐'.includes(mark) ? [at] : []));
  return marks.slice(0, -1).map((start, at) => ({
    start: start + 2,
    width: Math.max(0, (marks[at + 1] ?? start) - start - 3),
  }));
}
