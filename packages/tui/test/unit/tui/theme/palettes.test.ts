import { Chalk } from 'chalk';
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_THEMES,
  DEFAULT_THEME_ID,
  AURA_CODE_DARK_THEME,
  AURA_CODE_LIGHT_THEME,
} from '../../../../src/tui/theme/palettes.js';
import {
  TUI_SYNTAX_TONE_NAMES,
  TUI_THEME_COLOR_NAMES,
} from '../../../../src/tui/theme/contracts.js';
import {
  AURA_CODE_THEME_CONTRAST_POLICY,
  contrastRatio,
} from '../../../helpers/theme-contrast.js';

/** Dominant hue after Chalk maps a color to the xterm 256-color palette. */
function xterm256(color: string): string {
  const code = Number(/48;5;(\d+)m/u.exec(new Chalk({ level: 2 }).bgHex(color)(' '))?.[1]);
  if (code >= 232) return 'grey';
  const cube = code - 16;
  const [red = 0, green = 0, blue = 0] = [Math.floor(cube / 36), Math.floor(cube / 6) % 6, cube % 6];
  if (green > red && red === blue) return 'green';
  if (red > green && green === blue) return 'red';
  return `cube ${red}/${green}/${blue}`;
}

/** Every palette in both appearances of every built-in theme. */
const ALL_PALETTES = BUILT_IN_THEMES.flatMap((theme) => [
  { theme, palette: theme.dark },
  { theme, palette: theme.light },
]);

describe('built-in TUI themes', () => {
  it('ships one theme: porcelain neutrals, one celadon, and separate warning and error colors', () => {
    expect(BUILT_IN_THEMES.map((theme) => theme.id)).toEqual(['aura']);
    for (const { colors } of [AURA_CODE_DARK_THEME, AURA_CODE_LIGHT_THEME]) {
      expect(new Set([colors.brand, colors.signal, colors.accent, colors.success]).size).toBe(1);
      expect(new Set([colors.brand, colors.warning, colors.error]).size).toBe(3);
      for (const neutral of [colors.text, colors.muted, colors.dim, colors.border, colors.line]) {
        const channels = (neutral.slice(1).match(/../gu) ?? []).map((part) => parseInt(part, 16));
        expect(Math.max(...channels) - Math.min(...channels), neutral).toBeLessThanOrEqual(20);
      }
    }
    expect(AURA_CODE_DARK_THEME.colors.brand).toBe('#93B8A8');
    expect(DEFAULT_THEME_ID).toBe('aura');
  });

  // Many terminals only offer the 256-color cube, whose dark steps are so coarse that a
  // tinted near-black can come out as saturated teal or purple.
  it.each(ALL_PALETTES)(
    'keeps background hues on 256-color terminals for $palette.appearance',
    ({ palette }) => {
      const { colors } = palette;
      expect(xterm256(colors.userMessageBg)).toBe('grey');
      expect(xterm256(colors.surfaceBg)).toBe('grey');
      expect(xterm256(colors.diffAddedBg)).toBe('green');
      expect(xterm256(colors.diffRemovedBg)).toBe('red');
    },
  );

  it.each(ALL_PALETTES)(
    'enforces readable semantic colors for $theme.id $palette.appearance',
    ({ palette }) => {
      const background = AURA_CODE_THEME_CONTRAST_POLICY.backgrounds[palette.appearance];

      for (const role of AURA_CODE_THEME_CONTRAST_POLICY.normalText.roles) {
        const exception = AURA_CODE_THEME_CONTRAST_POLICY.normalText.exceptions.find(
          (candidate) => candidate.appearance === palette.appearance && candidate.role === role,
        );
        expect(
          contrastRatio(palette.colors[role], background),
          `${palette.id}.${palette.appearance}.${role} must remain readable against ${background}`,
        ).toBeGreaterThanOrEqual(
          exception?.minimum ?? AURA_CODE_THEME_CONTRAST_POLICY.normalText.minimum,
        );
      }
      for (const role of AURA_CODE_THEME_CONTRAST_POLICY.nonText.roles) {
        expect(
          contrastRatio(palette.colors[role], background),
          `${palette.id}.${palette.appearance}.${role} must stay distinguishable against ${background}`,
        ).toBeGreaterThanOrEqual(AURA_CODE_THEME_CONTRAST_POLICY.nonText.minimum);
      }
    },
  );

  it.each(ALL_PALETTES)(
    'defines every color and syntax tone for $theme.id $palette.appearance',
    ({ palette }) => {
      for (const name of TUI_THEME_COLOR_NAMES) {
        expect(palette.colors[name], `${palette.id}.${name}`).toMatch(
          /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/iu,
        );
      }
      for (const tone of TUI_SYNTAX_TONE_NAMES) {
        expect(palette.syntax[tone], `${palette.id}.syntax.${tone}`).toMatch(
          /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/iu,
        );
      }
    },
  );

  it.each(ALL_PALETTES)(
    'keeps syntax text legible for $theme.id $palette.appearance',
    ({ palette }) => {
      const background = AURA_CODE_THEME_CONTRAST_POLICY.backgrounds[palette.appearance];
      // Comments are the lowest-emphasis token but still have to be readable.
      expect(contrastRatio(palette.syntax.overlay2, background)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(palette.syntax.text, background)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('gives every built-in theme a matching id across both appearances', () => {
    for (const theme of BUILT_IN_THEMES) {
      expect(theme.dark.id).toBe(theme.id);
      expect(theme.light.id).toBe(theme.id);
      expect(theme.source).toBe('builtin');
      expect(theme.label.length).toBeGreaterThan(0);
    }
    const ids = BUILT_IN_THEMES.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
