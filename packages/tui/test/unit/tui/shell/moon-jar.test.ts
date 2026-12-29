import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi, visibleWidth } from '../../../../src/tui/rendering/text.js';
import {
  RESTING_LIGHT,
  renderHorizon,
  workingLight,
} from '../../../../src/tui/shell/horizon.js';
import { TuiWelcome, type TuiWelcomeContent } from '../../../../src/tui/shell/welcome/component.js';
import {
  MOON_JAR_COLUMNS,
  MOON_JAR_ROWS,
  renderMoonJar,
} from '../../../../src/tui/shell/welcome/moon-jar.js';
import type { TuiShellState } from '../../../../src/tui/shell/contracts.js';
import {
  AURA_CODE_DARK_THEME,
  AURA_CODE_LIGHT_THEME,
} from '../../../../src/tui/theme/palettes.js';
import { applyTuiRenderTheme, getTuiThemeSnapshot } from '../../../../src/tui/theme/runtime.js';

const TONE = { highlight: '#E4DDCF', shadow: '#7F8D8B' } as const;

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

describe('moon jar', () => {
  it.each(['dark', 'light'] as const)('fills a fixed box with thin lines on %s', (appearance) => {
    const rows = renderMoonJar({ appearance, ...TONE });
    expect(rows).toHaveLength(MOON_JAR_ROWS);
    for (const row of rows) {
      expect(visibleWidth(row)).toBe(MOON_JAR_COLUMNS);
      expect(stripAnsi(row)).toMatch(/^[ ─]+$/u);
      expect(row).not.toMatch(/\x1b\[48;/u);
    }
  });

  it('is widest at the waist and never quite symmetrical, like the real jars', () => {
    const outline = renderMoonJar({ appearance: 'light', ...TONE }).map((row) => {
      const plain = stripAnsi(row);
      return [plain.indexOf('─'), plain.length - 1 - plain.lastIndexOf('─')] as const;
    });
    const widths = outline.map(([left, right]) => MOON_JAR_COLUMNS - left - right);
    const widest = widths.indexOf(Math.max(...widths));
    expect(widest).toBeGreaterThanOrEqual(3);
    expect(widest).toBeLessThanOrEqual(8);
    expect(widths[0]).toBeLessThan(widths[widest]! / 1.8);
    expect(widths.at(-1)).toBeLessThan(widths[widest]! / 1.8);
    expect(outline.some(([left, right]) => left !== right)).toBe(true);
  });

  it('leaves the shade empty on dark instead of drawing lines too dark to see', () => {
    const reds = renderMoonJar({ appearance: 'dark', ...TONE }).flatMap(penColors).map(([r]) => r!);
    expect(Math.min(...reds)).toBeGreaterThanOrEqual(58);
    expect(Math.max(...reds)).toBeLessThanOrEqual(0xe4);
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
  const drawsJar = (lines: readonly string[]) => plain(lines).some((line) => line.includes('──'));

  it('sets the name, model, folder and three tips beside the jar', () => {
    const lines = plain(welcome().render(120));
    const beside = lines.map((line) => line.slice(36)).filter(Boolean);
    expect(drawsJar(lines)).toBe(true);
    expect(beside.slice(0, 3)).toEqual(['A u r a   C o d e', 'Acme M3  high', '~/my-shop']);
    expect(beside).toHaveLength(6);
  });

  it.each([
    ['a narrow terminal', 60, 40],
    ['a low terminal', 120, 20],
  ])('keeps only the words on %s', (_name, width, rows) => {
    const lines = welcome({ rows: () => rows }).render(width);
    expect(drawsJar(lines)).toBe(false);
    expect(plain(lines).join('\n')).toContain('A u r a   C o d e');
  });

  it('drops the jar where its shades cannot be shown', () => {
    applyTuiRenderTheme(AURA_CODE_DARK_THEME, 2);
    expect(drawsJar(welcome().render(120))).toBe(false);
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
    const news = 'New in 1.0.0  Moon jar';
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
