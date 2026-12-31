/**
 * Arranges the welcome: the logo on the left and the words beside it. The app and the first frame
 * both use it, so what appears while the app loads is already in its final place.
 */
import { LOGO_COLUMNS, LOGO_ROWS } from './logo.js';
import type { TuiWelcomeTip } from './design.js';
import { WORDMARK_COLUMNS } from './wordmark.js';

export type WelcomeRole = 'text' | 'muted' | 'dim' | 'brand' | 'warning' | 'error';

/** Styling and measuring, supplied by whoever draws. */
export interface WelcomePaint {
  text(role: WelcomeRole, value: string, bold?: boolean): string;
  width(value: string): number;
  truncate(value: string, width: number): string;
}

export interface WelcomeFrame {
  readonly width: number;
  readonly height: number;
  /** Drawn rows; omitted when the terminal cannot show the logo's colors. */
  readonly logo?: readonly string[];
  /** The name in drawn rows, used beside the logo where it fits; elsewhere the name is text. */
  readonly wordmark?: readonly string[];
  readonly model?: string;
  readonly effort?: string;
  readonly folder: string;
  readonly tips: readonly TuiWelcomeTip[];
  readonly notice?: { readonly text: string; readonly role: 'warning' | 'error' };
  readonly news?: string;
}

const LOGO_MIN_COLUMNS = 72;
const LOGO_MIN_ROWS = 24;
const LOGO_INDENT = 2;
const LOGO_GAP = 6;
const TEXT_INDENT = 2;
const KEY_COLUMNS = 14;
const NAMES = ['A u r a   C o d e', 'Aura Code', 'Aura', 'A'] as const;

/** Whether the logo fits a terminal of this size, borders included. */
export function welcomeShowsLogo(columns: number, rows: number): boolean {
  return columns >= LOGO_MIN_COLUMNS && rows >= LOGO_MIN_ROWS;
}

export function composeWelcomeFrame(frame: WelcomeFrame, paint: WelcomePaint): string[] {
  const width = Math.max(0, Math.floor(frame.width));
  if (width === 0) return [];
  const { logo } = frame;
  if (logo && logo.length + 2 <= frame.height) {
    const left = LOGO_INDENT + LOGO_COLUMNS + LOGO_GAP;
    const room = width - left;
    const words = wordRows(frame, room, paint);
    const name = frame.wordmark && room >= WORDMARK_COLUMNS ? frame.wordmark : [words.name];
    const beside: readonly string[] = [
      '',
      '',
      ...name,
      '',
      words.model,
      words.folder,
      '',
      ...padRows(words.tips, 3),
      '',
      words.notice,
    ];
    return [
      '',
      ...Array.from({ length: LOGO_ROWS }, (_, row) => {
        const text = beside[row] ?? '';
        const drawn = `${' '.repeat(LOGO_INDENT)}${logo[row] ?? ''}`;
        return text ? `${drawn}${' '.repeat(LOGO_GAP)}${text}` : drawn;
      }),
      '',
    ];
  }

  const words = wordRows(frame, width - TEXT_INDENT, paint);
  // Blocks leave from the end when the terminal is low; the name stays to the last.
  const blocks = [
    [words.name],
    [words.model, words.folder],
    words.tips,
    [words.notice],
  ].map((rows) => rows.filter(Boolean));
  const notice = blocks.pop() ?? [];
  const shown = blocks.filter((rows) => rows.length > 0);
  if (notice.length > 0) shown.splice(1, 0, notice);
  for (;;) {
    const rows = ['', ...shown.flatMap((block, index) => (index > 0 ? ['', ...block] : block)), ''];
    if (rows.length <= frame.height || shown.length === 1) {
      const indent = ' '.repeat(Math.min(TEXT_INDENT, Math.max(0, width - 1)));
      const lines = rows.map((row) => (row ? `${indent}${row}` : row));
      return lines.length <= frame.height
        ? lines
        : lines.filter(Boolean).slice(0, Math.max(1, frame.height));
    }
    shown.pop();
  }
}

function wordRows(frame: WelcomeFrame, available: number, paint: WelcomePaint) {
  const room = Math.max(1, available);
  const name = NAMES.find((candidate) => candidate.length <= room) ?? '';
  const effort = frame.effort ? `  ${frame.effort}` : '';
  const model = frame.model
    ? `${paint.text('muted', paint.truncate(frame.model, Math.max(1, room - effort.length)))}${paint.text('dim', effort)}`
    : '';
  const { notice, news } = frame;
  return {
    name: paint.text('text', name, true),
    model,
    folder: paint.text('muted', paint.truncate(frame.folder, room)),
    tips:
      room < KEY_COLUMNS + 8
        ? []
        : frame.tips.map(({ key, text }) => {
            const gap = ' '.repeat(Math.max(2, KEY_COLUMNS - paint.width(key)));
            const textRoom = Math.max(1, room - paint.width(key) - gap.length);
            return `${paint.text('brand', key)}${gap}${paint.text('muted', paint.truncate(text, textRoom))}`;
          }),
    notice: notice
      ? paint.text(notice.role, paint.truncate(notice.text, room))
      : news
        ? paint.text('dim', paint.truncate(news, room))
        : '',
  };
}

function padRows(rows: readonly string[], count: number): string[] {
  return Array.from({ length: count }, (_, index) => rows[index] ?? '');
}
