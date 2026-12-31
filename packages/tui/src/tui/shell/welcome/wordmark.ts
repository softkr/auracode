/**
 * The product name beside the logo, drawn in the same fine dots and running through the logo's
 * colors from its cyan fold to its pink corner.
 *
 * `first-frame.ts` draws this before the app loads, so import nothing beyond pure color math.
 */
import { mixRgb, parseHex, trueColor, type Rgb } from '../../theme/tone.js';

export const WORDMARK_ROWS = 3;
export const WORDMARK_COLUMNS = 39;

const DOTS = [
  ' ⣼⠛⣧  ⣀ ⢀⡀⢀⡀⣀ ⢀⣀⢀⡀  ⢠⡾⠛⠻⣦  ⣀⡀  ⣀⡀⣿  ⣀⡀ ',
  '⢰⣏⣀⣹⡆ ⣿ ⢸⡇⢸⡟⠉ ⣿⠉⢻⡇  ⢸⡇    ⣾⠉⢹⡆⢸⡏⠙⣿ ⣾⣉⣹⡆',
  '⣾⠉⠉⠉⣷ ⢿⣤⢾⡇⢸⡇  ⢿⣤⢾⡇  ⠘⢷⣤⣴⠟ ⠻⣤⡼⠃⠸⣧⡴⣿ ⠻⣭⣭⠅',
];

/** Taken from the inks in `logo.ts`, left to right. */
const DARK_STOPS = ['#40D3F0', '#66B7FF', '#8F8FFF', '#A97CF0', '#E373C6'].map(parseHex);
const LIGHT_STOPS = ['#0087A0', '#246FAD', '#514AB4', '#6736A5', '#972B7F'].map(parseHex);

export function renderWordmark(appearance: 'dark' | 'light'): string[] {
  const stops = appearance === 'light' ? LIGHT_STOPS : DARK_STOPS;
  // The colors lean with the slant of the logo: each row is one cell ahead of the row above.
  const last = WORDMARK_COLUMNS + WORDMARK_ROWS - 2;
  return DOTS.map((dots, row) => {
    const line = [...dots]
      .map((cell, column) =>
        cell === ' ' ? cell : `${trueColor(colorAt(stops, (column + row) / last))}${cell}`,
      )
      .join('');
    return `${line}\x1b[39m`;
  });
}

function colorAt(stops: readonly Rgb[], position: number): Rgb {
  const scaled = position * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  return mixRgb(stops[index]!, stops[index + 1]!, scaled - index);
}
