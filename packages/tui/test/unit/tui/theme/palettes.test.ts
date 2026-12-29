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

/** Every palette in both appearances of every built-in theme. */
const ALL_PALETTES = BUILT_IN_THEMES.flatMap((theme) => [
  { theme, palette: theme.dark },
  { theme, palette: theme.light },
]);

describe('built-in TUI themes', () => {
  it('ships one theme: greys, one green, and separate warning and error colors', () => {
    expect(BUILT_IN_THEMES.map((theme) => theme.id)).toEqual(['aura']);
    for (const { colors } of [AURA_CODE_DARK_THEME, AURA_CODE_LIGHT_THEME]) {
      expect(new Set([colors.brand, colors.signal, colors.accent, colors.success]).size).toBe(1);
      expect(new Set([colors.brand, colors.warning, colors.error]).size).toBe(3);
      for (const grey of [colors.text, colors.muted, colors.dim, colors.border, colors.line]) {
        expect(new Set(grey.slice(1).match(/../gu)).size, grey).toBe(1);
      }
    }
    expect(AURA_CODE_DARK_THEME.colors.brand).toBe('#3FEF7F');
    expect(DEFAULT_THEME_ID).toBe('aura');
  });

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
