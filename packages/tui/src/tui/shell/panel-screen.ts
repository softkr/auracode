/** Layout shared by the panels that cover the whole screen. */
import { VStack, type Component } from '../engine/public.js';
import { resolveTuiLayoutPolicy } from './layout-policy.js';

/** Below this height the hints stay at the bottom edge and the content scrolls between. */
const MIN_NATURAL_ROWS = 12;

/** Draws at the same left column as the conversation behind it. */
export function renderInset(
  width: number,
  render: (width: number) => readonly string[],
): string[] {
  const padding = resolveTuiLayoutPolicy(width).horizontalPadding;
  if (padding === 0) return [...render(width)];
  const prefix = ' '.repeat(padding);
  return render(Math.max(1, width - padding * 2)).map((line) => (line ? `${prefix}${line}` : ''));
}

export function insetPart(render: (width: number) => readonly string[]): Component {
  return { render: (width) => renderInset(width, render), invalidate: () => undefined };
}

/**
 * Title, content and hints directly below one another: a short list does not push its keys to
 * the far end of the screen, and a long one scrolls without moving them off it.
 */
export function createPanelScreenLayout(parts: {
  readonly header: Component;
  readonly body: Component;
  readonly footer: Component;
}): VStack {
  const natural = ({ height }: { readonly height: number }) => height >= MIN_NATURAL_ROWS;
  const pinned = ({ height }: { readonly height: number }) => height < MIN_NATURAL_ROWS;
  const fixed = { basis: 'auto', shrink: 0 } as const;
  const yielding = { basis: 'auto', shrink: 1, minSize: 1 } as const;
  return new VStack([
    { component: parts.header, ...fixed, visible: natural },
    { component: parts.body, ...yielding, visible: natural },
    { component: parts.footer, ...fixed, visible: natural },
    { component: parts.header, ...yielding, visible: pinned },
    { component: parts.body, basis: 0, grow: 1, shrink: 1, minSize: 1, visible: pinned },
    { component: parts.footer, ...yielding, visible: pinned },
  ]);
}
