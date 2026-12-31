/**
 * The product name beside the logo, drawn in the same fine dots and running through the logo's
 * colors from its cyan fold to its pink corner.
 *
 * `first-frame.ts` draws this before the app loads, so import nothing beyond the logo and pure color math.
 */
import { parseHex, sweepRgb, trueColor } from '../../theme/tone.js';
import { LOGO_SWEEP } from './logo.js';

export const WORDMARK_ROWS = 3;
export const WORDMARK_COLUMNS = 39;

const DOTS = [
  ' ⣼⠛⣧  ⣀ ⢀⡀⢀⡀⣀ ⢀⣀⢀⡀  ⢠⡾⠛⠻⣦  ⣀⡀  ⣀⡀⣿  ⣀⡀ ',
  '⢰⣏⣀⣹⡆ ⣿ ⢸⡇⢸⡟⠉ ⣿⠉⢻⡇  ⢸⡇    ⣾⠉⢹⡆⢸⡏⠙⣿ ⣾⣉⣹⡆',
  '⣾⠉⠉⠉⣷ ⢿⣤⢾⡇⢸⡇  ⢿⣤⢾⡇  ⠘⢷⣤⣴⠟ ⠻⣤⡼⠃⠸⣧⡴⣿ ⠻⣭⣭⠅',
];

export function renderWordmark(appearance: 'dark' | 'light'): string[] {
  const stops = LOGO_SWEEP[appearance].map(parseHex);
  // The colors lean with the slant of the logo: each row is one cell ahead of the row above.
  const last = WORDMARK_COLUMNS + WORDMARK_ROWS - 2;
  return DOTS.map((dots, row) => {
    const line = [...dots]
      .map((cell, column) =>
        cell === ' ' ? cell : `${trueColor(sweepRgb(stops, (column + row) / last))}${cell}`,
      )
      .join('');
    return `${line}\x1b[39m`;
  });
}
