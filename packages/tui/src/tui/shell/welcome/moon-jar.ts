/**
 * The welcome's moon jar: a white porcelain vessel thrown in two halves and joined at the waist,
 * so its two sides never quite match. It is engraved in thin lines, light from the upper left.
 *
 * This file and `frame.ts` draw the first frame before the app loads, so neither may import
 * anything beyond pure color math.
 */
import { mixRgb, parseHex, trueColor, type Rgb } from '../../theme/tone.js';

export const MOON_JAR_ROWS = 12;
export const MOON_JAR_COLUMNS = 28;

const HALF_WIDTH = 12.6;
const LIP = 0.36;
const FOOT = 0.3;
/** Two thin rules per row: one in the middle of the cell and one at its lower edge. */
const LINE = '\x1b[4m─\x1b[24m';

export interface MoonJarTone {
  readonly appearance: 'dark' | 'light';
  /** Lit porcelain. */
  readonly highlight: string;
  /** Porcelain in shade, or the ink used on a light background. */
  readonly shadow: string;
}

export function renderMoonJar(tone: MoonJarTone): string[] {
  const highlight = parseHex(tone.highlight);
  const shadow = parseHex(tone.shadow);
  return Array.from({ length: MOON_JAR_ROWS }, (_, row) => {
    let line = '';
    let pen = '';
    for (let column = 0; column < MOON_JAR_COLUMNS; column += 1) {
      const light = lightAt(row, column);
      const color =
        light === undefined
          ? undefined
          : tone.appearance === 'light'
            ? inkColor(light, shadow)
            : porcelainColor(light, highlight, shadow);
      if (!color) {
        line += ' ';
        continue;
      }
      const next = trueColor(color);
      if (next !== pen) line += next;
      pen = next;
      line += LINE;
    }
    return `${line}\x1b[39m`;
  });
}

/** Brightness from 0 to 1, or `undefined` outside the jar. */
function lightAt(row: number, column: number): number | undefined {
  const u = (column + 0.5 - MOON_JAR_COLUMNS / 2) / HALF_WIDTH;
  const v = (row + 0.5) / MOON_JAR_ROWS;
  const [left, right] =
    row === 0 ? [LIP, LIP] : row === MOON_JAR_ROWS - 1 ? [FOOT, FOOT] : profile(v);
  if (u < 0 ? -u >= left : u >= right) return undefined;
  const y = v * 2 - 1;
  return Math.max(0, 0.64 - 0.5 * u - 0.36 * y - 0.36 * (u * u + y * y));
}

/** Half widths of the wall; the seam pushes the two sides apart by a hair. */
function profile(v: number): readonly [number, number] {
  const wall = Math.sqrt(Math.max(0, 1 - Math.abs((v * 2 - 1) * 0.93) ** 2.25));
  const seam = 0.014 * Math.sin((v - 0.5) * 9);
  return [wall * (1 + seam), wall * (1 - 0.022 * Math.sin(v * 3.1) - seam)];
}

/** Lines darker than a dark grey terminal would read as dirt, so the shade is left empty. */
const DARKEST_LINE = 58;

function porcelainColor(light: number, highlight: Rgb, shadow: Rgb): Rgb | undefined {
  const glaze = mixRgb(shadow, highlight, light * 1.3);
  const color = mixRgb([0, 0, 0], glaze, 0.17 + 0.8 * Math.min(1, light * 1.2));
  return color[0] < DARKEST_LINE ? undefined : color;
}

/** On paper the porcelain is the paper itself, and ink gathers where the light does not reach. */
function inkColor(light: number, ink: Rgb): Rgb {
  return mixRgb([255, 255, 255], ink, 0.2 + 0.72 * (1 - Math.min(1, light * 1.25)) ** 1.4);
}
