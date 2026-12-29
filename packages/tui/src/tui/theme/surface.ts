import { visibleWidth } from '../rendering/text.js';
import { tuiChalk, tuiColors } from './runtime.js';

/** A full reset without the reset itself, so the surface is reopened after it. */
const EXPLICIT_RESET = '\x1b[22m\x1b[23m\x1b[24m\x1b[27m\x1b[29m\x1b[39m\x1b[49m';

/** Pads one row to `width` and paints it on the raised surface of the single-pane layout. */
export function paintTuiSurface(line: string, width: number): string {
  const padded = `${line}${' '.repeat(Math.max(0, width - visibleWidth(line)))}`;
  return tuiChalk.bgHex(tuiColors.surfaceBg)(padded.replaceAll('\x1b[0m', EXPLICIT_RESET));
}
