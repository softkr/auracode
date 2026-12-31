/** Small color math for drawings. Keep it free of imports: the first frame loads it. */
export type Rgb = readonly [number, number, number];

export function parseHex(hex: string): Rgb {
  const digits = hex.length === 4 ? hex.replace(/[0-9a-f]/giu, '$&$&') : hex;
  const value = Number.parseInt(digits.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `amount` of `to` laid over `from`, clamped to 0–1. */
export function mixRgb(from: Rgb, to: Rgb, amount: number): Rgb {
  const share = Math.max(0, Math.min(1, amount));
  const channel = (index: 0 | 1 | 2) =>
    Math.round(from[index] + (to[index] - from[index]) * share);
  return [channel(0), channel(1), channel(2)];
}

export function trueColor([red, green, blue]: Rgb): string {
  return `\x1b[38;2;${red};${green};${blue}m`;
}

/** The color at `position` (0–1) of a sweep through evenly spaced stops. */
export function sweepRgb(stops: readonly Rgb[], position: number): Rgb {
  const scaled = Math.max(0, Math.min(1, position)) * (stops.length - 1);
  const index = Math.min(Math.max(0, stops.length - 2), Math.floor(scaled));
  const from = stops[index]!;
  return mixRgb(from, stops[index + 1] ?? from, scaled - index);
}
