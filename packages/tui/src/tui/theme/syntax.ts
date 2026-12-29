import type { ChalkInstance } from 'chalk';
import type { Theme } from 'cli-highlight';
import type { TuiResolvedAppearance, TuiThemeColors, TuiThemeSyntaxTones } from './contracts.js';

export type SyntaxTone = keyof TuiThemeSyntaxTones;

/**
 * Pale RGB colors collapse to white when Chalk approximates them to ANSI16, so
 * greens and greys are named explicitly.
 */
const ANSI16_SYNTAX_STYLES = {
  dark: {
    blue: 'whiteBright',
    flamingo: 'white',
    green: 'green',
    mauve: 'greenBright',
    overlay2: 'whiteBright',
    peach: 'whiteBright',
    pink: 'green',
    red: 'green',
    sapphire: 'greenBright',
    subtext0: 'white',
    teal: 'green',
    text: 'white',
    yellow: 'whiteBright',
  },
  light: {
    blue: 'black',
    flamingo: 'black',
    green: 'green',
    mauve: 'green',
    overlay2: 'gray',
    peach: 'green',
    pink: 'green',
    red: 'green',
    sapphire: 'green',
    subtext0: 'black',
    teal: 'green',
    text: 'black',
    yellow: 'black',
  },
} as const satisfies Record<TuiResolvedAppearance, Record<SyntaxTone, keyof ChalkInstance>>;

/**
 * Builds the Highlight.js token map for whichever theme is currently active.
 * `tones` is read on every call so a theme switch is picked up without
 * re-creating the highlight theme object.
 */
export function createSyntaxHighlightTheme(
  chalk: ChalkInstance,
  tones: () => TuiThemeSyntaxTones,
  appearance: () => TuiResolvedAppearance,
  status: Pick<TuiThemeColors, 'success' | 'error'>,
): Theme {
  const color = (tone: SyntaxTone) => (text: string) => {
    const mode = appearance();
    if (chalk.level !== 1) return chalk.hex(tones()[tone])(text);
    const styled = chalk[ANSI16_SYNTAX_STYLES[mode][tone]](text);
    // Bright white + dim remains legible where ANSI bright-black is very dark.
    return mode === 'dark' && tone === 'overlay2' ? chalk.dim(styled) : styled;
  };
  const strong = (text: string) => chalk.bold(color('red')(text));

  // Highlight.js token mapping, adapted to ANSI output. As in Codex,
  // terminal-hostile italic, underline, and syntax-theme backgrounds are intentionally omitted.
  return {
    default: color('text'),
    keyword: color('mauve'),
    built_in: color('red'),
    type: color('yellow'),
    literal: color('peach'),
    number: color('peach'),
    regexp: color('pink'),
    string: color('green'),
    subst: color('subtext0'),
    symbol: color('flamingo'),
    class: color('yellow'),
    function: color('blue'),
    title: color('blue'),
    params: color('text'),
    comment: color('overlay2'),
    doctag: color('red'),
    meta: color('peach'),
    'meta-keyword': color('peach'),
    'meta-string': color('green'),
    section: color('blue'),
    tag: color('teal'),
    name: color('mauve'),
    'builtin-name': color('red'),
    attr: color('blue'),
    attribute: color('green'),
    variable: color('mauve'),
    bullet: color('teal'),
    code: color('green'),
    emphasis: color('red'),
    strong,
    formula: color('teal'),
    link: color('sapphire'),
    quote: color('green'),
    'selector-tag': color('yellow'),
    'selector-id': color('blue'),
    'selector-class': color('teal'),
    'selector-attr': color('mauve'),
    'selector-pseudo': color('teal'),
    'template-tag': color('flamingo'),
    'template-variable': color('flamingo'),
    addition: (text) => chalk.hex(status.success)(text),
    deletion: (text) => chalk.hex(status.error)(text),
  };
}
