import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi, visibleWidth } from '../../../../src/tui/rendering/text.js';
import {
  RESTING_LIGHT,
  WELCOME_LIGHT,
  renderHorizon,
  workingLight,
} from '../../../../src/tui/shell/horizon.js';
import { TuiWelcome, type TuiWelcomeContent } from '../../../../src/tui/shell/welcome/component.js';
import { LOGO_COLUMNS, LOGO_ROWS, LOGO_SWEEP, renderLogo } from '../../../../src/tui/shell/welcome/logo.js';
import {
  renderWordmark,
  WORDMARK_COLUMNS,
  WORDMARK_ROWS,
} from '../../../../src/tui/shell/welcome/wordmark.js';
import type { TuiShellState } from '../../../../src/tui/shell/contracts.js';
import {
  AURA_CODE_DARK_THEME,
  AURA_CODE_LIGHT_THEME,
} from '../../../../src/tui/theme/palettes.js';
import { applyTuiRenderTheme, getTuiThemeSnapshot } from '../../../../src/tui/theme/runtime.js';

/** Foreground colors in the order they are switched on. */
function penColors(line: string): number[][] {
  return [...line.matchAll(/\x1b\[38;2;(\d+);(\d+);(\d+)m/gu)].map((match) =>
    match.slice(1, 4).map(Number),
  );
}

const original = getTuiThemeSnapshot();
beforeEach(() => applyTuiRenderTheme(AURA_CODE_DARK_THEME, 3));
afterEach(() =>
  applyTuiRenderTheme(
    original.appearance === 'light' ? AURA_CODE_LIGHT_THEME : AURA_CODE_DARK_THEME,
    original.colorLevel,
  ),
);

describe('logo', () => {
  it.each(['dark', 'light'] as const)('fills a fixed box with fine dots on %s', (appearance) => {
    const rows = renderLogo(appearance);
    expect(rows).toHaveLength(LOGO_ROWS);
    for (const row of rows) {
      expect(visibleWidth(row)).toBe(LOGO_COLUMNS);
      expect(stripAnsi(row)).toMatch(/^[ \u2801-\u28ff]+$/u);
      expect(row).not.toMatch(/\x1b\[48;/u);
    }
  });

  it('gives every drawn cell a color of its own set', () => {
    for (const appearance of ['dark', 'light'] as const) {
      const inks = renderLogo(appearance).flatMap(penColors);
      expect(new Set(inks.map(String)).size).toBeGreaterThan(20);
      expect(inks.flat().every(Number.isFinite)).toBe(true);
    }
  });

  it('stays visible on a dark grey terminal without glaring', () => {
    const lightness = renderLogo('dark')
      .flatMap(penColors)
      .map(([r, g, b]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!);
    expect(Math.min(...lightness)).toBeGreaterThan(90);
    expect(Math.max(...lightness)).toBeLessThan(200);
  });
});

describe('wordmark', () => {
  it.each(['dark', 'light'] as const)('draws the name in the dots of the logo on %s', (appearance) => {
    const rows = renderWordmark(appearance);
    expect(rows).toHaveLength(WORDMARK_ROWS);
    for (const row of rows) {
      expect(visibleWidth(row)).toBe(WORDMARK_COLUMNS);
      expect(stripAnsi(row)).toMatch(/^[ \u2801-\u28ff]+$/u);
      expect(row).not.toMatch(/\x1b\[48;/u);
      expect(penColors(row).flat().every(Number.isFinite)).toBe(true);
    }
  });
});

describe('horizon', () => {
  const brightest = (line: string) => {
    const reds = penColors(line).map(([r]) => r!);
    return Math.max(...reds);
  };

  it('draws one unbroken line of the asked width without a background', () => {
    for (const width of [0, 1, 7, 150]) {
      const line = renderHorizon(width, RESTING_LIGHT, { base: '#3A3733', lit: '#E4DDCF' });
      expect(stripAnsi(line)).toBe('─'.repeat(width));
      expect(line).not.toMatch(/\x1b\[48;/u);
    }
  });

  it('glows less at rest than while working', () => {
    const tone = { base: '#3A3733', lit: '#E4DDCF' };
    expect(brightest(renderHorizon(100, RESTING_LIGHT, tone))).toBeLessThan(
      brightest(renderHorizon(100, workingLight(0), tone)),
    );
  });

  it.each(['dark', 'light'] as const)('carries the colors of the logo below it on %s', (appearance) => {
    const base = '#808080';
    const line = renderHorizon(120, WELCOME_LIGHT, { base, lit: LOGO_SWEEP[appearance] });
    expect(stripAnsi(line)).toBe('─'.repeat(120));
    const colors = penColors(line);
    const [red, , blue] = colors[0]!;
    // Cyan at the left edge, and nothing but the plain line at the right one.
    expect(blue! - red!).toBeGreaterThan(40);
    for (const channel of colors.at(-1)!) expect(Math.abs(channel - 128)).toBeLessThan(6);
  });

  it('moves the light slowly enough to follow without effort', () => {
    for (let at = 0; at < 22_000; at += 250) {
      const step = Math.abs(workingLight(at + 250).at - workingLight(at).at);
      expect(step).toBeLessThan(0.07);
      expect(workingLight(at).at).toBeGreaterThanOrEqual(0.05);
      expect(workingLight(at).at).toBeLessThanOrEqual(0.95);
    }
    expect(workingLight(11_000).at).toBeCloseTo(workingLight(0).at);
  });
});

describe('welcome', () => {
  const state: TuiShellState = {
    version: '1.0.0',
    workspace: '/Users/dev/my-shop',
    homeDir: '/Users/dev',
    runtimeStatus: 'ready',
    model: 'Acme M3',
    effort: 'high',
  };
  const welcome = (content: TuiWelcomeContent = {}, overrides: Partial<TuiShellState> = {}) =>
    new TuiWelcome({ ...state, ...overrides }, undefined, { rows: () => 40, ...content });
  const plain = (lines: readonly string[]) => lines.map((line) => stripAnsi(line).trimEnd());
  const drawsLogo = (lines: readonly string[]) => plain(lines).some((line) => /[\u2801-\u28ff]/u.test(line));

  it('sets the name, model, folder and three tips beside the logo', () => {
    const lines = plain(welcome().render(120));
    const beside = lines.map((line) => line.slice(36)).filter(Boolean);
    const name = plain(renderWordmark('dark'));
    expect(drawsLogo(lines)).toBe(true);
    expect(beside.slice(0, 5)).toEqual([...name, 'Acme M3  high', '~/my-shop']);
    expect(beside).toHaveLength(8);
    expect(lines.join('\n')).not.toContain('A u r a');
  });

  it('writes the name as text where the drawn one does not fit beside the logo', () => {
    const room = 36 + WORDMARK_COLUMNS;
    expect(plain(welcome().render(room)).join('\n')).not.toContain('A u r a');
    const narrow = plain(welcome().render(room - 1));
    expect(drawsLogo(narrow)).toBe(true);
    expect(narrow.join('\n')).toContain('A u r a   C o d e');
  });

  it('keeps a notice in view below the drawn name', () => {
    const lines = plain(welcome({}, { runtimeStatus: 'error' }).render(120));
    expect(lines).toHaveLength(LOGO_ROWS + 2);
    expect(lines.join('\n')).toContain('Aura Code hit an error.');
  });

  it.each([
    ['a narrow terminal', 60, 40],
    ['a low terminal', 120, 20],
  ])('keeps only the words on %s', (_name, width, rows) => {
    const lines = welcome({ rows: () => rows }).render(width);
    expect(drawsLogo(lines)).toBe(false);
    expect(plain(lines).join('\n')).toContain('A u r a   C o d e');
  });

  it('drops the logo where its shades cannot be shown', () => {
    applyTuiRenderTheme(AURA_CODE_DARK_THEME, 2);
    expect(drawsLogo(welcome().render(120))).toBe(false);
  });

  it('fits any size', () => {
    for (const width of [0, 1, 2, 5, 12, 24, 40, 71, 72, 100, 200]) {
      for (const height of [1, 2, 4, 9, 14, 30]) {
        const lines = welcome({}, { workspace: '/작업/아주-긴-폴더-이름/프로젝트' }).renderViewport(
          width,
          height,
        );
        expect(lines.length).toBeLessThanOrEqual(height);
        for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
      }
    }
  });

  it('shows the remembered model until the runtime names one', () => {
    const view = welcome(
      { rememberedModel: { model: 'Old M1', effort: 'low' } },
      { model: undefined, effort: undefined },
    );
    expect(plain(view.render(120)).join('\n')).toContain('Old M1  low');
    expect(view.shownModel()).toEqual({ model: 'Old M1', effort: 'low' });
    view.setState(state);
    expect(plain(view.render(120)).join('\n')).toContain('Acme M3  high');
    expect(view.shownModel()).toEqual({ model: 'Acme M3', effort: 'high' });
  });

  it('prefers a problem over news and stays silent when all is well', () => {
    const news = 'New in 1.0.0  New logo';
    expect(plain(welcome({ news }).render(120)).join('\n')).toContain(news);
    const failing = plain(welcome({ news }, { runtimeStatus: 'error' }).render(120)).join('\n');
    expect(failing).toContain('Aura Code hit an error. Check /status for details.');
    expect(failing).not.toContain(news);
    expect(plain(welcome().render(120)).join('\n')).not.toMatch(/ready|status|news/iu);
  });

  it('keeps the banner as it was when the conversation began', () => {
    const view = welcome();
    const banner = view.renderPrelude(120);
    view.setState({ ...state, model: 'Acme M4', runtimeStatus: 'error' });
    expect(view.renderPrelude(120)).toEqual(banner);
  });

  it('strips terminal controls from the folder and the model', () => {
    const lines = welcome({}, { workspace: '/x\x1b]0;owned\x07y', model: 'm\x1b[31m' }).render(120);
    expect(lines.join('')).not.toMatch(/\x1b\]0;|\x1b\[31m/u);
  });
});
