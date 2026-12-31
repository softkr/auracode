import { stripAnsi, truncateToWidth, visibleWidth, wrapTextWithAnsi } from '../rendering/text.js';
import { renderHorizon, WELCOME_LIGHT } from '../shell/horizon.js';
import { LOGO_SWEEP } from '../shell/welcome/logo.js';
import {
  getTuiThemeSnapshot,
  renderTuiKeyHints,
  tuiChalk as chalk,
  tuiColors as colors,
} from '../theme/runtime.js';

export type TuiPanelTone = 'signal' | 'warning' | 'error' | 'success';

export interface TuiPanelFrame {
  readonly title: string;
  readonly meta?: string;
  readonly body: readonly string[];
  readonly footer?: string | readonly string[];
}

/** Panel text starts where the draft text does, after the prompt mark. */
export const PANEL_INDENT = 2;
/** From this height on, a blank row sets the title apart from the content. */
const ROOMY_HEIGHT = 14;

/**
 * A panel is open: a line in the logo colors, the title, the content, then the key hints.
 * Layout and rendering share one size budget so the content cannot displace the close hint.
 */
export function panelLayout(
  width: number,
  height?: number,
  footer?: TuiPanelFrame['footer'],
  options: { readonly dense?: boolean } = {},
) {
  const safeWidth = Math.max(0, Math.floor(width));
  const safeHeight = height === undefined ? Infinity : Math.max(0, Math.floor(height));
  const framed = safeWidth >= 12 && safeHeight >= 6;
  const roomy = framed && !options.dense && safeHeight >= ROOMY_HEIGHT;
  const contentWidth = panelContentWidth(safeWidth, framed);
  const footerLines = renderPanelFooter(footer, contentWidth);
  const footerBudget = Math.max(1, Math.floor((safeHeight - 2) / 3));
  const visibleFooter =
    footerLines.length <= footerBudget
      ? footerLines
      : [...footerLines.slice(0, Math.max(0, footerBudget - 1)), ...footerLines.slice(-1)];
  const overhead =
    (framed ? 2 : 1) +
    (roomy ? 1 : 0) +
    visibleFooter.length +
    (framed && visibleFooter.length ? 1 : 0);
  const bodyHeight = Math.max(0, safeHeight - overhead);
  return {
    contentWidth,
    bodyHeight,
    /** Rendered row of the first content row, for panels that map mouse rows. */
    bodyStart: (framed ? 2 : 1) + (roomy ? 1 : 0),
    render(frame: Omit<TuiPanelFrame, 'footer'>, tone: TuiPanelTone = 'signal'): string[] {
      if (!safeWidth || !safeHeight) return [];
      const body = frame.body.slice(0, bodyHeight);
      const lines = framed
        ? [
            ...renderPanelHeader(frame.title, frame.meta, safeWidth, tone),
            ...(roomy && body.length ? [''] : []),
            ...body.map((line) => renderPanelRow(line, safeWidth)),
            ...(visibleFooter.length
              ? ['', ...visibleFooter.map((line) => renderPanelRow(line, safeWidth))]
              : []),
          ]
        : [
            truncateToWidth(chalk.bold.hex(colors[tone])(frame.title), safeWidth, '…'),
            ...body,
            ...visibleFooter,
          ];
      // In very short windows, prioritize the final cancel/close hint.
      return (
        safeHeight === 1 && visibleFooter.length
          ? visibleFooter.slice(-1)
          : lines.slice(0, safeHeight)
      ).map((line) => truncateToWidth(line, safeWidth, ''));
    },
  };
}

export function renderPanelFrame(
  frame: TuiPanelFrame,
  width: number,
  height?: number,
  tone: TuiPanelTone = 'signal',
  options: { readonly dense?: boolean } = {},
): string[] {
  return panelLayout(width, height, frame.footer, options).render(frame, tone);
}

export function panelContentWidth(width: number, framed = width >= 12): number {
  return Math.max(0, Math.floor(width) - (framed ? PANEL_INDENT : 0));
}

export function renderPanelFooter(footer: TuiPanelFrame['footer'], width: number): string[] {
  if (!footer || width <= 0) return [];
  const entries = typeof footer === 'string' ? [footer] : footer;
  const actions = entries.flatMap((entry) => stripAnsi(entry).split(' · '));
  const exits = actions.filter((action) => /^(?:Esc|Ctrl\+C)\b/iu.test(action));
  const others = actions.filter((action) => !/^(?:Esc|Ctrl\+C)\b/iu.test(action));
  return [[...others, ...exits].join(' · ')].flatMap((entry) => {
    const lines: string[] = [];
    let line = '';
    // Wrap by action groups so Esc close cannot split into separate Esc and close lines.
    for (const action of stripAnsi(entry).split(' · ')) {
      const joined = line ? `${line} · ${action}` : action;
      if (visibleWidth(joined) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      const wrapped = wrapTextWithAnsi(action, Math.max(1, width));
      lines.push(...wrapped.slice(0, -1));
      line = wrapped.at(-1) ?? '';
    }
    if (line) lines.push(line);
    return lines.map(renderTuiKeyHints);
  });
}

/** The line and the title row under it; a panel too narrow for the line keeps the title. */
export function renderPanelHeader(
  title: string,
  meta: string | undefined,
  width: number,
  tone: TuiPanelTone = 'signal',
): string[] {
  const paint = chalk.bold.hex(colors[tone]);
  if (width < 12) return [truncateToWidth(paint(title), Math.max(0, width), '')];
  const contentWidth = panelContentWidth(width);
  const metaBudget = meta ? contentWidth - visibleWidth(meta) - 2 : 0;
  // The meta line gives way before it would cut the title down to a stub.
  const shownMeta = meta && metaBudget >= Math.min(6, visibleWidth(title)) ? meta : undefined;
  const label = paint(truncateToWidth(title, shownMeta ? metaBudget : contentWidth, '…'));
  const gap = contentWidth - visibleWidth(label) - visibleWidth(shownMeta ?? '');
  return [
    renderPanelLine(width, tone),
    renderPanelRow(
      shownMeta ? `${label}${' '.repeat(gap)}${chalk.hex(colors.muted)(shownMeta)}` : label,
      width,
    ),
  ];
}

/** The logo colors for an ordinary panel; its own color for one that warns or reports. */
export function renderPanelLine(width: number, tone: TuiPanelTone = 'signal'): string {
  const { appearance, colorLevel } = getTuiThemeSnapshot();
  if (colorLevel < 3) {
    return chalk.hex(tone === 'signal' ? colors.line : colors[tone])('─'.repeat(width));
  }
  return renderHorizon(width, WELCOME_LIGHT, {
    base: colors.border,
    lit: tone === 'signal' ? LOGO_SWEEP[appearance] : colors[tone],
  });
}

export function renderPanelRow(content: string, width: number): string {
  if (width < 12) return truncateToWidth(content, Math.max(0, width), '');
  if (!content) return '';
  return `${' '.repeat(PANEL_INDENT)}${truncateToWidth(content, panelContentWidth(width), '')}`;
}

/** The closing rows of a panel: a blank row, then the key hints. */
export function renderPanelHints(footer: TuiPanelFrame['footer'], width: number): string[] {
  const rows = renderPanelFooter(footer, panelContentWidth(width));
  return rows.length ? ['', ...rows.map((line) => renderPanelRow(line, width))] : [];
}
