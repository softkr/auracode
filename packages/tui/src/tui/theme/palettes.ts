import type {
  TuiResolvedAppearance,
  TuiThemeColors,
  TuiThemeDefinition,
  TuiThemeSyntaxTones,
} from './contracts.js';

function palette(
  id: string,
  appearance: TuiResolvedAppearance,
  colors: TuiThemeColors,
  syntax: TuiThemeSyntaxTones,
) {
  return Object.freeze({
    id,
    appearance,
    colors: Object.freeze(colors),
    syntax: Object.freeze(syntax),
  });
}

/**
 * Default Aura Code palette, taken from Korean ceramics: porcelain for text, celadon for the
 * brand and changes, ochre for commands and warnings, iron red for failures and danger, and cobalt for
 * code and links. All of them are low in chroma and close in brightness, so none of them glares.
 * Backgrounds are plain greys, because a tint this dark turns bright on 256-color terminals.
 * The values are frozen in place so a theme switch can never mutate a palette another theme
 * still references.
 */
export const AURA_CODE_DARK_THEME = palette(
  'aura',
  'dark',
  {
    brand: '#93B8A8',
    wordmarkHighlight: '#E4DDCF',
    wordmarkShadow: '#7F8D8B',
    signal: '#93B8A8',
    orbit: '#A9C2B6',
    accent: '#93B8A8',
    markdownHeading: '#E2DCCF',
    markdownCode: '#92A9C6',
    markdownLink: '#9DB2CD',
    userMessageBg: '#1D1D1D',
    surfaceBg: '#272727',
    diffAddedBg: '#173019',
    diffRemovedBg: '#3D1919',
    text: '#D2CCC0',
    muted: '#A8A399',
    dim: '#918B81',
    border: '#3A3733',
    line: '#5F5B54',
    success: '#93B8A8',
    warning: '#CBAA74',
    error: '#D08872',
  },
  {
    blue: '#D9D3C7',
    flamingo: '#C4B3A3',
    green: '#A0BCAC',
    mauve: '#92A9C6',
    overlay2: '#8D877D',
    peach: '#CBAA74',
    pink: '#B8AEC2',
    red: '#C9A08F',
    sapphire: '#9DB2CD',
    subtext0: '#A8A399',
    teal: '#93B8A8',
    text: '#D2CCC0',
    yellow: '#C6B68F',
  },
);

/** Ink on paper: the same pigments, dark enough for a white background. */
export const AURA_CODE_LIGHT_THEME = palette(
  'aura',
  'light',
  {
    brand: '#2F6B57',
    wordmarkHighlight: '#A39C8E',
    wordmarkShadow: '#3A3732',
    signal: '#2F6B57',
    orbit: '#3F6E5D',
    accent: '#2F6B57',
    markdownHeading: '#1F1D19',
    markdownCode: '#3A5C86',
    markdownLink: '#335A8A',
    userMessageBg: '#F3F3F3',
    surfaceBg: '#E8E8E8',
    diffAddedBg: '#DDF0E1',
    diffRemovedBg: '#FBE4E0',
    text: '#2E2B26',
    muted: '#5C574E',
    dim: '#6F695F',
    border: '#E0DDD6',
    line: '#8C867B',
    success: '#2F6B57',
    warning: '#7D5A1E',
    error: '#A2452C',
  },
  {
    blue: '#1F1D19',
    flamingo: '#6B4F3C',
    green: '#2F6B57',
    mauve: '#3A5C86',
    overlay2: '#6F695F',
    peach: '#7D5A1E',
    pink: '#5D4B73',
    red: '#8A4A36',
    sapphire: '#335A8A',
    subtext0: '#5C574E',
    teal: '#2F6B57',
    text: '#2E2B26',
    yellow: '#6A5522',
  },
);

/** Default palette for the active appearance. */
export function defaultPalette(appearance: TuiResolvedAppearance) {
  return appearance === 'light' ? AURA_CODE_LIGHT_THEME : AURA_CODE_DARK_THEME;
}

export const DEFAULT_THEME_ID = 'aura';

/**
 * The theme every lookup falls back to. Exported as a concrete value so callers
 * never have to assert a built-in exists.
 */
export const DEFAULT_THEME: TuiThemeDefinition = Object.freeze({
  id: AURA_CODE_DARK_THEME.id,
  label: 'Aura Code',
  description: 'Moon-jar porcelain, celadon, ochre and iron',
  source: 'builtin',
  dark: AURA_CODE_DARK_THEME,
  light: AURA_CODE_LIGHT_THEME,
});

export const BUILT_IN_THEMES: readonly TuiThemeDefinition[] = Object.freeze([DEFAULT_THEME]);

export function builtinTheme(id: string): TuiThemeDefinition | undefined {
  return BUILT_IN_THEMES.find((theme) => theme.id === id);
}
