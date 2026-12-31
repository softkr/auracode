import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { TuiHelpPanel } from '../../../../src/tui/features/help/panel.js';

describe('help panel', () => {
  it.each([true, false])('lists every key once (queue enabled: %s)', (queueEnabled) => {
    const panel = new TuiHelpPanel({ commands: [], queueEnabled, onCancel: vi.fn() });
    const rows = panel.render(200).map(stripVTControlCharacters);
    const start = rows.findIndex((row) => row.includes('Keyboard shortcuts'));
    const end = rows.findIndex((row) => row.includes('Slash commands'));
    const keys = rows
      .slice(start + 1, end)
      .map((row) => row.trim().split(/ {2,}/u)[0])
      .filter(Boolean);

    expect(keys).toContain('Enter');
    expect(keys).toContain('Ctrl+O');
    expect(new Set(keys).size).toBe(keys.length);
  });
});
