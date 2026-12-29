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
 * Default Aura Code palette: greys and one phosphor green, which also marks success.
 * Amber and red are kept for warnings and errors. The values are frozen in place so a
 * theme switch can never mutate a palette another theme still references.
 */
export const AURA_CODE_DARK_THEME = palette(
  'aura',
  'dark',
  {
    brand: '#3FEF7F',
    wordmarkHighlight: '#A6FFC4',
    wordmarkShadow: '#1FB85A',
    signal: '#3FEF7F',
    orbit: '#A3E8BD',
    accent: '#3FEF7F',
    markdownHeading: '#F5F5F5',
    markdownCode: '#A3E8BD',
    markdownLink: '#3FEF7F',
    userMessageBg: '#1F1F1F',
    surfaceBg: '#14241B',
    diffAddedBg: '#12351F',
    diffRemovedBg: '#45191C',
    text: '#E0E0E0',
    muted: '#A3A3A3',
    dim: '#6E6E6E',
    border: '#2E2E2E',
    line: '#6A6A6A',
    success: '#3FEF7F',
    warning: '#FFB000',
    error: '#FF5C57',
  },
  {
    blue: '#F5F5F5',
    flamingo: '#C4C4C4',
    green: '#A9CDB6',
    mauve: '#7FDDA0',
    overlay2: '#7D7D7D',
    peach: '#C9E8D3',
    pink: '#BFE3CC',
    red: '#BFE3CC',
    sapphire: '#A3E8BD',
    subtext0: '#A3A3A3',
    teal: '#A3E8BD',
    text: '#E0E0E0',
    yellow: '#D0D0D0',
  },
);

export const AURA_CODE_LIGHT_THEME = palette(
  'aura',
  'light',
  {
    brand: '#0B7A3B',
    wordmarkHighlight: '#2FB866',
    wordmarkShadow: '#075C2B',
    signal: '#0B7A3B',
    orbit: '#3A6B4E',
    accent: '#0B7A3B',
    markdownHeading: '#111111',
    markdownCode: '#1D6B3F',
    markdownLink: '#0B7A3B',
    userMessageBg: '#F4F4F4',
    surfaceBg: '#E6F4EB',
    diffAddedBg: '#DDF6E5',
    diffRemovedBg: '#FDE7E6',
    text: '#1F1F1F',
    muted: '#5C5C5C',
    dim: '#8A8A8A',
    border: '#E6E6E6',
    line: '#757575',
    success: '#0B7A3B',
    warning: '#8A5A00',
    error: '#C62828',
  },
  {
    blue: '#111111',
    flamingo: '#4A4A4A',
    green: '#3A6B4E',
    mauve: '#0B7A3B',
    overlay2: '#757575',
    peach: '#2E6345',
    pink: '#2E6345',
    red: '#2E6345',
    sapphire: '#1D6B3F',
    subtext0: '#5C5C5C',
    teal: '#1D6B3F',
    text: '#1F1F1F',
    yellow: '#3D3D3D',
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
  description: 'Greys and one phosphor green',
  source: 'builtin',
  dark: AURA_CODE_DARK_THEME,
  light: AURA_CODE_LIGHT_THEME,
});

export const BUILT_IN_THEMES: readonly TuiThemeDefinition[] = Object.freeze([DEFAULT_THEME]);

export function builtinTheme(id: string): TuiThemeDefinition | undefined {
  return BUILT_IN_THEMES.find((theme) => theme.id === id);
}
