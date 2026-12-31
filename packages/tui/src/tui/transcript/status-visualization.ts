import { GLYPH } from '../theme/glyphs.js';
import type { Component } from '../rendering/component.js';
import { visibleWidth, wrapTextWithAnsi } from '../rendering/text.js';
import { sanitizeTerminalText } from '../rendering/terminal-text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';
import type {
  TranscriptInspectionReport,
  TranscriptInspectionRow,
  TranscriptInspectionSection,
  TranscriptInspectionTone,
} from './model.js';

const MAX_CONTENT_WIDTH = 128;

/** A compact configuration summary of the current Session. */
export class StatusVisualization implements Component {
  constructor(
    private readonly report: TranscriptInspectionReport,
    /** The panel around it already shows the title and the state. */
    private readonly untitled = false,
  ) {}

  invalidate(): void {}

  render(rawWidth: number): string[] {
    const width = Math.min(MAX_CONTENT_WIDTH, Math.max(0, Math.floor(rawWidth)));
    if (width === 0) return [];
    const lines = this.untitled ? [] : this.header(width);
    const rows = statusRows(this.report.sections);
    const labelWidth = Math.min(18, Math.max(0, ...rows.map((row) => visibleWidth(row.label))));
    if (rows.length) {
      if (lines.length) lines.push('');
      lines.push(...rows.flatMap((row) => renderRow(row, width, labelWidth)));
    }

    const warnings = (this.report.warnings ?? []).map(flatten).filter(Boolean);
    if (warnings.length) {
      lines.push(
        '',
        ...wrapTextWithAnsi(chalk.bold.hex(colors.warning)('! Needs attention'), width),
      );
      for (const warning of warnings) {
        lines.push(...wrapTextWithAnsi(chalk.hex(colors.warning)(`! ${warning}`), width));
      }
    }
    if (this.report.footer) {
      lines.push(
        '',
        ...wrapTextWithAnsi(chalk.hex(colors.dim)(flatten(this.report.footer)), width),
      );
    }
    return lines;
  }

  private header(width: number): string[] {
    const title = chalk.bold.hex(colors.text)(`▌ ${flatten(this.report.title)}`);
    const badge = this.report.badge;
    const badgeLabel = badge
      ? paintTone(`${badgeMarker(badge.tone)} ${humanBadge(badge.label)}`, badge.tone)
      : '';
    return badgeLabel && visibleWidth(title) + 2 + visibleWidth(badgeLabel) <= width
      ? [
          `${title}${' '.repeat(width - visibleWidth(title) - visibleWidth(badgeLabel))}${badgeLabel}`,
        ]
      : [
          ...wrapTextWithAnsi(title, width),
          ...(badgeLabel ? wrapTextWithAnsi(badgeLabel, width) : []),
        ];
  }
}

/** What a panel shows beside its own title instead: the version and the state. */
export function inspectionPanelMeta(report: TranscriptInspectionReport): string | undefined {
  if (report.visualization?.kind === 'context' || report.visualization?.kind === 'usage') {
    return undefined;
  }
  const version = / · (v\S+)$/u.exec(flatten(report.title))?.[1];
  const badge = report.badge
    ? `${badgeMarker(report.badge.tone)} ${humanBadge(report.badge.label)}`
    : undefined;
  return [version, badge].filter(Boolean).join('   ') || undefined;
}

function statusRows(sections: readonly TranscriptInspectionSection[]): TranscriptInspectionRow[] {
  const order = ['Model', 'Workspace', 'Permissions', 'Instructions', 'Provider', 'Mode', 'Session'];
  return order.flatMap((title) => {
    const section = sections.find((candidate) => candidate.title === title);
    if (!section) return [];
    const rows = section.rows;
    const find = (label: string) => rows.find((row) => row.label === label);
    if (title === 'Model') {
      const model = find('Model');
      if (!model) return [...rows];
      const effort = find('Think effort');
      const thinking = find('Thinking');
      const detail = effort
        ? `${effort.value} effort`
        : thinking
          ? `Thinking ${thinking.value.toLocaleLowerCase('en-US')}`
          : undefined;
      return [{ ...model, value: `${model.value}${detail ? ` (${detail})` : ''}` }];
    }
    if (title === 'Workspace') {
      const worktree = find('Worktree');
      return rows
        .filter((row) => row !== worktree)
        .map((row) =>
          row.label === 'Branch' && worktree
            ? { ...row, value: `${row.value} · ${worktree.value}` }
            : row,
        );
    }
    if (title === 'Provider') return rows.filter((row) => row.label === 'Provider');
    return rows.map((row) => (row.label === 'Session ID' ? { ...row, label: 'Session' } : row));
  });
}

function renderRow(
  row: TranscriptInspectionRow,
  width: number,
  labelWidth: number,
  renderedValue = paintTone(flatten(row.value), row.tone ?? 'neutral'),
): string[] {
  const label = flatten(row.label);
  const paintedLabel = chalk.hex(colors.muted)(`${label}:`);
  if (width < labelWidth + 18) {
    return [...wrapTextWithAnsi(paintedLabel, width), ...wrapTextWithAnsi(renderedValue, width)];
  }
  const indent = labelWidth + 2;
  const valueLines = wrapTextWithAnsi(renderedValue, width - indent);
  return valueLines.map(
    (line, index) =>
      `${index === 0 ? `${paintedLabel}${' '.repeat(Math.max(1, labelWidth - visibleWidth(label) + 1))}` : ' '.repeat(indent)}${line}`,
  );
}

function badgeMarker(tone: TranscriptInspectionTone): string {
  if (tone === 'success') return GLYPH.on;
  if (tone === 'warning' || tone === 'error') return '!';
  if (tone === 'accent') return GLYPH.waiting;
  return GLYPH.off;
}

function humanBadge(value: string): string {
  const normalized = flatten(value).toLocaleLowerCase('en-US');
  return normalized ? `${normalized[0]?.toLocaleUpperCase('en-US')}${normalized.slice(1)}` : '';
}

function paintTone(value: string, tone: TranscriptInspectionTone): string {
  const color =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'error'
          ? colors.error
          : tone === 'accent'
            ? colors.signal
            : colors.text;
  return chalk.hex(color)(value);
}

function flatten(value: string): string {
  return sanitizeTerminalText(value).replace(/\s+/gu, ' ').trim();
}
