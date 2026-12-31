/** The one line above the prompt: bright where the light falls, fading out on both sides. */
import { mixRgb, parseHex, sweepRgb, trueColor } from '../theme/tone.js';

export interface HorizonLight {
  /** Center of the light, 0 at the left edge and 1 at the right. */
  readonly at: number;
  readonly spread: number;
  readonly strength: number;
}

/** Under the logo: it starts below the drawing and fades out to the right. */
export const WELCOME_LIGHT: HorizonLight = { at: 0.06, spread: 0.75, strength: 0.62 };
export const RESTING_LIGHT: HorizonLight = { at: 0.5, spread: 0.6, strength: 0.34 };

/** One slow way across and back. */
const PASS_MS = 11_000;

/** Where the light stands after `elapsedMs` of work. */
export function workingLight(elapsedMs: number): HorizonLight {
  return {
    at: 0.5 - 0.44 * Math.cos((elapsedMs / PASS_MS) * Math.PI * 2),
    spread: 0.16,
    strength: 0.85,
  };
}

export function renderHorizon(
  width: number,
  light: HorizonLight,
  /** Several `lit` colors sweep from the left edge across the reach of the light. */
  tone: { readonly base: string; readonly lit: string | readonly string[] },
): string {
  const base = parseHex(tone.base);
  const lit = (typeof tone.lit === 'string' ? [tone.lit] : tone.lit).map(parseHex);
  let line = '';
  let pen = '';
  for (let column = 0; column < width; column += 1) {
    const position = (column + 0.5) / width;
    const distance = Math.abs(position - light.at) / light.spread;
    const next = trueColor(
      mixRgb(
        base,
        sweepRgb(lit, position / light.spread),
        light.strength * Math.exp(-3 * distance ** 2),
      ),
    );
    if (next !== pen) line += next;
    pen = next;
    line += '─';
  }
  return line ? `${line}\x1b[39m` : '';
}
