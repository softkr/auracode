import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { stripAnsi, visibleWidth } from '../../../../src/tui/rendering/text.js';
import { selectInteractionViewportRows } from '../../../../src/tui/shell/inline-panel.js';
import { applyTuiRenderTheme } from '../../../../src/tui/theme/runtime.js';
import { AURA_CODE_DARK_THEME } from '../../../../src/tui/theme/palettes.js';
import {
  panelLayout,
  renderPanelFrame,
  renderPanelLine,
} from '../../../../src/tui/widgets/panel-frame.js';

const palette = AURA_CODE_DARK_THEME;
const plain = (lines: readonly string[]) => lines.map((line) => stripAnsi(line).trimEnd());
const frame = {
  title: 'Permission',
  meta: 'Bash',
  body: ['› Ask', '  Auto'],
  footer: '↑↓ select · Esc close · Enter apply',
};

afterEach(() => applyTuiRenderTheme(palette, 3));

describe('shared vocabulary', () => {
  const root = fileURLToPath(new URL('../../../../src/tui/', import.meta.url));
  const sources = (readdirSync(root, { recursive: true }) as string[])
    .filter((path) => /^(?:agent-team|background-work|features|shell)\/.*\.ts$/u.test(path))
    .map((path) => ({
      path,
      code: readFileSync(`${root}${path}`, 'utf8').replace(/^\s*(?:\/\/|\/?\*).*$/gmu, ''),
    }));

  it('spells every key one way and says one thing for each', () => {
    const other =
      /[↑←]\/[↓→]|↑↓ (?:move|choose)|Esc (?:return|go back|dismiss)|['`] ?(?:enter|esc|tab) [a-z]+ · |· (?:enter|esc|tab|ctrl\+[a-z]) /u;
    expect(sources.filter(({ code }) => other.test(code)).map(({ path }) => path)).toEqual([]);
  });

  it('takes status signs from the shared list', () => {
    const sign = /['`][✓×◆●○◎›]/u;
    expect(sources.filter(({ code }) => sign.test(code)).map(({ path }) => path)).toEqual([]);
  });
});

describe('panel frame', () => {
  it('draws a line, the title, the content and the hints, without a box', () => {
    expect(plain(renderPanelFrame(frame, 40))).toEqual([
      '─'.repeat(40),
      '  Permission                        Bash',
      '',
      '  › Ask',
      '    Auto',
      '',
      '  ↑↓ select   Enter apply   Esc close',
    ]);
  });

  it('never exceeds the size it was given and keeps the close hint', () => {
    const body = Array.from({ length: 30 }, (_, index) => `row ${index}`);
    for (const width of [1, 8, 12, 30, 90]) {
      for (const height of [1, 3, 6, 13, 14, 24]) {
        const lines = renderPanelFrame({ ...frame, body, footer: 'Esc close' }, width, height);
        expect(lines.length).toBeLessThanOrEqual(height);
        expect(lines.every((line) => visibleWidth(line) <= width)).toBe(true);
        if (width >= 12) expect(plain(lines).at(-1)?.trim()).toBe('Esc close');
      }
    }
  });

  it('reports where the content starts', () => {
    for (const height of [4, 8, 20]) {
      const layout = panelLayout(40, height, 'Esc close');
      const rows = plain(layout.render({ title: 'Title', body: ['first'] }));
      expect(rows[layout.bodyStart]?.trim()).toBe('first');
    }
  });

  it('sweeps the logo colors, takes the warning color, and stays plain without true color', () => {
    applyTuiRenderTheme(palette, 3);
    const colors = (line: string) => new Set(line.match(/\x1b\[38;2;[\d;]+m/gu)).size;
    expect(colors(renderPanelLine(60))).toBeGreaterThan(20);
    expect(renderPanelLine(60, 'warning')).not.toBe(renderPanelLine(60));
    applyTuiRenderTheme(palette, 2);
    expect(renderPanelLine(60)).not.toContain('38;2;');
    expect(stripAnsi(renderPanelLine(60))).toBe('─'.repeat(60));
  });

  it('gives up blank rows before content when a panel must be cut', () => {
    const lines = ['line', 'title', '', 'question', '', '› one', 'two', '', 'hints'];
    const shown = (height: number) =>
      selectInteractionViewportRows(lines, height).map((index) => lines[index]);
    expect(shown(6)).toEqual(['line', 'title', 'question', '› one', 'two', 'hints']);
    expect(shown(7)).toEqual(['line', 'title', '', 'question', '› one', 'two', 'hints']);
    expect(shown(4)).toHaveLength(4);
    expect(shown(4).at(-1)).toBe('hints');
  });
});
