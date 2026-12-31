/**
 * The welcome's logo: the folded ribbon of `docs/assets/logo.png`, drawn in fine dots.
 *
 * A Braille cell holds two by four dots, which is fine enough for the slanted edges and the small
 * triangle inside. The colors follow the logo with its neon tones calmed down, because a terminal
 * stays on screen all day.
 *
 * `first-frame.ts` draws this before the app loads, so import nothing beyond pure color math.
 */
import { parseHex, trueColor } from '../../theme/tone.js';

export const LOGO_ROWS = 14;
export const LOGO_COLUMNS = 28;

const DOTS = [
  '          ⢀⣾⣿⣿⣿⣿⣿⣿⣷         ',
  '          ⣼⣿⣿⣿⣿⣿⣿⣿⣿⣧        ',
  '         ⣸⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣇       ',
  '        ⢰⣿⣿⣿⣿⣿⠏⠹⣿⣿⣿⣿⣿⡆      ',
  '       ⢠⣿⣿⣿⣿⣿⡟  ⢻⣿⣿⣿⣿⣿⡄     ',
  '      ⢀⣿⣿⣿⣿⣿⡿    ⢿⣿⣿⣿⣿⣿⡀    ',
  '      ⣾⣿⣿⣿⣿⣿⠁    ⠈⣿⣿⣿⣿⣿⣷    ',
  '     ⣼⣿⣿⣿⣿⣿⠃   ⣠⣴⣾⣿⣿⣿⣿⣿⣿⣧   ',
  '    ⣰⣿⣿⣿⣿⣿⠏ ⢠⣶⣿⣿⣿⣿⣿⠿⣿⣿⣿⣿⣿⣆  ',
  '   ⢰⣿⣿⣿⣿⣿⡟ ⢠⣿⣿⣿⣿⠟⠉  ⢹⣿⣿⣿⣿⣿⡄ ',
  '  ⢠⣿⣿⣿⣿⣿⡿  ⠸⣿⣿⣿⣿⣿⣶⣄⡀ ⢻⣿⣿⣿⣿⣿⡄',
  ' ⢀⣾⣿⣿⣿⣿⣿⠁    ⠉⠻⢿⣿⣿⣿⣿⣷⣬⣿⣿⣿⣿⣿⣷',
  ' ⣼⣿⣿⣿⣿⣿⠃        ⠈⠛⠿⣿⣿⣿⣿⣿⣿⣿⠿⠋',
  '⣸⣿⣿⣿⣿⣿⠏            ⠈⠙⠻⣿⡿⠟⠁  ',
];

/** The color of each cell, as a base-36 index into the inks below. */
const INK = [
  '          ppp55817l         ',
  '          00000p3os3        ',
  '         ppp0004o333i       ',
  '        5555pp6o33ll7a      ',
  '       18888jt  ll999tw     ',
  '      wg1a1tf    9bbbwwm    ',
  '      ccctfff    9dtagee    ',
  '     eewi77f   taj66jgqqq   ',
  '    kebsl77 2idmtajjdqqqnn  ',
  '   kksssll 220jtmt  hqnnnnn ',
  '  khooos3  220p681tw qnuuuur',
  ' hsvvvoss    p6jatwekznuxxxx',
  ' vyyvvvs        tweekkzxxxxr',
  'yyyyyyv            zkkznxr  ',
];

// prettier-ignore
const DARK_INKS = [
  '#20E1EA', '#77AAFF', '#00EFD3', '#6778D1', '#658DCC', '#59C4FD',
  '#46C3EF', '#6684DD', '#66B7FF', '#7B75E6', '#67A6FF', '#8674E9',
  '#9894FF', '#8184F6', '#A585FC', '#5C91DD', '#909DFF', '#9C6CDE',
  '#7387EB', '#54B7F3', '#A97CF0', '#6A7ADA', '#848BFF', '#E373C6',
  '#6A6EC4', '#40D3F0', '#C577E2', '#F6709E', '#7070CC', '#719DFB',
  '#F475B4', '#7664BD', '#8F8FFF', '#FF78A4', '#785FB5', '#A871E3',
];

// prettier-ignore
const LIGHT_INKS = [
  '#008F97', '#3A64B0', '#00957E', '#303984', '#2B4C80', '#017AAA',
  '#00799E', '#2E438E', '#246FAD', '#413595', '#2A61AB', '#4A3499',
  '#584DBD', '#4643A3', '#643FAF', '#214F8E', '#5158AF', '#5C2795',
  '#39469A', '#006FA1', '#6736A5', '#333B8B', '#4847AD', '#972B7F',
  '#333179', '#0087A0', '#7D3198', '#A7245B', '#383280', '#3659A7',
  '#A42B6F', '#3C2973', '#514AB4', '#AE2D60', '#3D256D', '#662C99',
];

/** The logo's colors from its cyan fold to its pink corner, for what stands beside it. */
export const LOGO_SWEEP = {
  dark: ['#40D3F0', '#66B7FF', '#8F8FFF', '#A97CF0', '#E373C6'],
  light: ['#0087A0', '#246FAD', '#514AB4', '#6736A5', '#972B7F'],
} as const;

export function renderLogo(appearance: 'dark' | 'light'): string[] {
  const inks = appearance === 'light' ? LIGHT_INKS : DARK_INKS;
  return DOTS.map((dots, row) => {
    let line = '';
    let pen = '';
    for (const [column, cell] of [...dots].entries()) {
      if (cell !== ' ') {
        const ink = trueColor(parseHex(inks[Number.parseInt(INK[row]![column]!, 36)]!));
        if (ink !== pen) line += ink;
        pen = ink;
      }
      line += cell;
    }
    return `${line}\x1b[39m`;
  });
}
