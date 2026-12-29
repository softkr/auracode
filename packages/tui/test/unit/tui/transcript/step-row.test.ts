import { describe, expect, it } from 'vitest';
import { Markdown } from '../../../../src/tui/engine/public.js';
import { stripAnsi, visibleWidth } from '../../../../src/tui/rendering/text.js';
import { tuiColors, tuiMarkdownTheme } from '../../../../src/tui/theme/runtime.js';
import {
  openMarkdownTables,
  renderStepRow,
  splitStepNote,
  STEP_TARGET_COLUMN,
  type TranscriptStepRow,
} from '../../../../src/tui/transcript/step-row.js';

const row = (step: Partial<TranscriptStepRow>, width = 120) =>
  stripAnsi(renderStepRow({ action: 'Read', color: tuiColors.muted, ...step }, width));
const markdown = (source: string, width = 60) =>
  new Markdown(source, 0, 0, tuiMarkdownTheme).render(width);
const opened = (source: string, width?: number) =>
  openMarkdownTables(markdown(source, width)).lines.map((line) => stripAnsi(line).trimEnd());

describe('step rows', () => {
  it('lines up targets and numbers from row to row', () => {
    const rows = [
      row({ action: 'Read', target: 'src/a.ts', note: '48 lines' }),
      row({ action: 'Delegating', target: 'verifier', note: '4.2s' }),
      row({ action: 'Edited', target: '세션.ts', note: '+12 -3' }),
    ];
    const column = (line: string, text: string) => visibleWidth(line.slice(0, line.indexOf(text)));
    expect(column(rows[0]!, 'src/a.ts')).toBe(STEP_TARGET_COLUMN);
    expect(column(rows[2]!, '세션.ts')).toBe(STEP_TARGET_COLUMN);
    expect(new Set([
      column(rows[0]!, '48 lines'),
      column(rows[1]!, '4.2s'),
      column(rows[2]!, '+12'),
    ]).size).toBe(1);
  });

  it('shows a long target in full while the terminal has room, then cuts the target only', () => {
    const target = 'x'.repeat(90);
    expect(row({ target, note: '2 lines' })).toBe(`  Read      ${target}  2 lines`);
    const narrow = row({ target, note: '2 lines' }, 60);
    expect(narrow).toMatch(/x… {2,}2 lines$/u);
    expect(visibleWidth(narrow)).toBeLessThanOrEqual(60);
  });

  it('never leaves the terminal', () => {
    for (let width = 0; width < 40; width += 1) {
      const line = row({ target: 'src/세션/아주-긴-이름.ts', note: 'Failed  4.2s' }, width);
      expect(visibleWidth(line), String(width)).toBeLessThanOrEqual(width);
    }
  });

  it.each([
    ['bun test · 12 output lines', { subject: 'bun test', note: '12 lines' }],
    ['ttl in src · 1 match', { subject: 'ttl in src', note: '1 match' }],
    ['make · no output', { subject: 'make', note: 'no output' }],
    ['user · append', { subject: 'user · append', note: '' }],
  ])('splits the count from %j', (summary, expected) => {
    expect(splitStepNote(summary)).toEqual(expected);
  });
});

describe('open tables', () => {
  const source = '| Name | State |\n| --- | --- |\n| 만료 | 30일 |\n| Count | 2 |';

  it('keeps one rule below the heading and no box', () => {
    expect(opened(source)).toEqual([
      'Name    State',
      '─────────────',
      '만료    30일',
      'Count   2',
    ]);
  });

  it('names the rows it removed, so committed rows can be mapped back', () => {
    const rendered = markdown(source);
    const { lines, removed } = openMarkdownTables(rendered);
    expect(lines.length + removed.length).toBe(rendered.length);
    expect(removed.map((index) => stripAnsi(rendered[index]!).trim()[0])).toEqual(['┌', '├', '└']);
  });

  it('separates rows again when a cell wraps', () => {
    const wrapped = opened(`| Name | Note |\n| --- | --- |\n| a | ${'word '.repeat(12)}|\n| b | c |`, 30);
    expect(wrapped.filter((line) => /^─+$/u.test(line))).toHaveLength(2);
  });

  it('leaves drawings and unfinished boxes alone', () => {
    for (const drawing of [
      ['┌──┐', '│ab│'],
      ['┌──┐', 'text', '└──┘'],
      ['┌──┐', '│ab│', '└────┘'],
    ]) {
      expect(openMarkdownTables(drawing)).toEqual({ lines: drawing, removed: [] });
    }
  });
});
