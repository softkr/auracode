import { GLYPH } from '../theme/glyphs.js';
import { truncateToWidth, wrapTextWithAnsi } from '../rendering/text.js';
import { sanitizeTerminalText } from '../rendering/terminal-text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';
import type { TranscriptCell } from './model.js';

export function renderShellBlock(cell: TranscriptCell, width: number): string[] {
  const columns = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (columns === 0) return [];
  const command = sanitizeTerminalText(cell.title ?? '');
  const output = sanitizeTerminalText(cell.content).replace(/\r\n/gu, '\n').replace(/\n$/u, '');
  const footer = sanitizeTerminalText(cell.detail ?? '');
  const border = chalk.hex(colors.warning);
  const statusColor =
    cell.status === 'failed'
      ? colors.error
      : cell.status === 'succeeded'
        ? colors.success
        : colors.warning;
  const marker =
    cell.status === 'failed'
      ? GLYPH.failed
      : cell.status === 'succeeded'
        ? GLYPH.done
        : cell.status === 'cancelled'
          ? GLYPH.off
          : GLYPH.on;
  const heading = command.startsWith('!!') ? 'Shell · Local only' : 'Shell';
  const status = `${marker} ${footer}`;
  if (columns < 5) {
    return wrapTextWithAnsi(`${heading}\n${command}\n${output}\n${status}`, columns).map((line) =>
      border(truncateToWidth(line, columns, '')),
    );
  }
  // The mark stands where a prompt has its own, because the user typed this command too.
  const innerWidth = columns - 2;
  const row = (line: string, lead = '  ') =>
    `${lead}${truncateToWidth(line, innerWidth, '')}`;
  const wrap = (text: string) => wrapTextWithAnsi(text.replace(/\t/gu, '    '), innerWidth);
  const emptyOutput = cell.status === 'running' ? 'Waiting for output…' : 'No output';
  const [first = '', ...more] = wrap(command.replace(/^!!?\s*/u, ''));
  return [
    row(chalk.bold.hex(colors.text)(first), `${border('!')} `),
    ...more.map((line) => row(chalk.bold.hex(colors.text)(line))),
    '',
    ...(output
      ? wrap(output).map((line) => row(chalk.hex(colors.text)(line)))
      : wrap(emptyOutput).map((line) => row(chalk.hex(colors.muted)(line)))),
    '',
    ...wrap(`${heading === 'Shell' ? '' : 'Local only  '}${status}`).map((line) =>
      row(chalk.hex(statusColor)(line)),
    ),
  ];
}
