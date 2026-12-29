import { describe, expect, it } from 'vitest';
import type { TuiThemeColors } from '../../../../src/tui/theme/contracts.js';
import {
  AURA_CODE_DARK_THEME,
  AURA_CODE_LIGHT_THEME,
} from '../../../../src/tui/theme/palettes.js';
import { contrastRatio } from '../../../helpers/theme-contrast.js';

/** Common backgrounds the dark palette has to stay readable on. */
const DARK_BACKGROUNDS = ['#000000', '#1E1E1E', '#262626', '#282A36'] as const;
const TEXT_ROLES = [
  'brand',
  'signal',
  'orbit',
  'accent',
  'markdownHeading',
  'markdownCode',
  'markdownLink',
  'text',
  'muted',
  'success',
  'warning',
  'error',
] as const satisfies readonly (keyof TuiThemeColors)[];

/** Lightness and chroma in OKLCH, where equal steps look equal. */
function oklch(hex: string): { lightness: number; chroma: number } {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(a, bb),
  };
}

describe('eye comfort', () => {
  const { colors, syntax } = AURA_CODE_DARK_THEME;

  it('keeps every dark color calm', () => {
    for (const [role, color] of [
      ...TEXT_ROLES.map((name) => [name, colors[name]] as const),
      ...Object.entries(syntax),
    ]) {
      expect(oklch(color).chroma, role).toBeLessThanOrEqual(role === 'error' ? 0.115 : 0.09);
    }
  });

  it('gives the colors that mark work nearly the same brightness', () => {
    for (const role of ['brand', 'warning', 'error', 'markdownCode'] as const) {
      const { lightness } = oklch(colors[role]);
      expect(lightness, role).toBeGreaterThanOrEqual(0.68);
      expect(lightness, role).toBeLessThanOrEqual(0.8);
    }
  });

  it('never uses pure white, and keeps body text clear but not glaring', () => {
    for (const color of [...Object.values(colors), ...Object.values(syntax)]) {
      expect(oklch(color).lightness, color).toBeLessThan(0.92);
    }
    const contrast = contrastRatio(colors.text, '#1E1E1E');
    expect(contrast).toBeGreaterThan(8.5);
    expect(contrast).toBeLessThan(11.5);
  });

  it.each(DARK_BACKGROUNDS)('stays readable on %s', (background) => {
    for (const role of TEXT_ROLES) {
      expect(contrastRatio(colors[role], background), role).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(colors.dim, background)).toBeGreaterThanOrEqual(4);
  });

  it('keeps text readable on every painted surface', () => {
    for (const palette of [AURA_CODE_DARK_THEME.colors, AURA_CODE_LIGHT_THEME.colors]) {
      for (const surface of ['userMessageBg', 'surfaceBg', 'diffAddedBg', 'diffRemovedBg'] as const) {
        expect(contrastRatio(palette.text, palette[surface]), surface).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('keeps the light palette readable on paper white', () => {
    for (const role of TEXT_ROLES) {
      expect(contrastRatio(AURA_CODE_LIGHT_THEME.colors[role], '#FFFFFF'), role)
        .toBeGreaterThanOrEqual(4.5);
    }
  });
});
