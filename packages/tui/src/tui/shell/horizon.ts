/** The one line above the prompt: bright where the light falls, fading out on both sides. */
import { mixRgb, parseHex, trueColor } from '../theme/tone.js';

export interface HorizonLight {
  /** Center of the light, 0 at the left edge and 1 at the right. */
  readonly at: number;
  readonly spread: number;
  readonly strength: number;
}

export const WELCOME_LIGHT: HorizonLight = { at: 0.12, spread: 0.42, strength: 0.62 };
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
  tone: { readonly base: string; readonly lit: string },
): string {
  const base = parseHex(tone.base);
  const lit = parseHex(tone.lit);
  let line = '';
  let pen = '';
  for (let column = 0; column < width; column += 1) {
    const distance = Math.abs((column + 0.5) / width - light.at) / light.spread;
    const next = trueColor(mixRgb(base, lit, light.strength * Math.exp(-3 * distance ** 2)));
    if (next !== pen) line += next;
    pen = next;
    line += '─';
  }
  return line ? `${line}\x1b[39m` : '';
}
