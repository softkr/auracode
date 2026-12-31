import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Terminal } from '../../../../src/tui/engine/public.js';
import { renderWordmark } from '../../../../src/tui/shell/welcome/wordmark.js';
import {
  adoptFirstFrame,
  firstFrameTips,
  paintFirstFrame,
  readFirstFrameRecord,
  releaseFirstFrame,
  rememberFirstFrame,
  type PaintFirstFrameInput,
} from '../../../../src/tui/first-frame.js';
import { composerText } from '../../../../src/tui/features/composer/copy.js';
import { stripAnsi } from '../../../../src/tui/rendering/text.js';
import { AURA_CODE_DARK_THEME } from '../../../../src/tui/theme/palettes.js';

const { colors } = AURA_CODE_DARK_THEME;
const RECORD = {
  version: '1.0.0',
  mode: 'regular',
  appearance: 'dark',
  colors,
  model: 'Acme M3',
  effort: 'high',
} as const;

let dataDir: string;
beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'aura-first-frame-'));
});
afterEach(() => {
  releaseFirstFrame();
  rmSync(dataDir, { recursive: true, force: true });
});

function start(overrides: Partial<PaintFirstFrameInput> & { rows?: number; columns?: number } = {}) {
  const { rows = 40, columns = 150, env, ...input } = overrides;
  const out: string[] = [];
  const errors: string[] = [];
  const raw: boolean[] = [];
  const exits: (() => void)[] = [];
  const stdin = {
    isTTY: true,
    setRawMode(on: boolean) {
      raw.push(on);
      return this;
    },
  } as unknown as PaintFirstFrameInput['stdin'];
  const stderr = {
    write: (text: string) => {
      errors.push(text);
      return true;
    },
  } as unknown as PaintFirstFrameInput['stderr'];
  const painted = paintFirstFrame({
    argv: [],
    env: { COLORTERM: 'truecolor', TERM: 'xterm-256color', AURA_DATA_DIR: dataDir, ...env },
    platform: 'darwin',
    cwd: '/Users/dev/my-shop',
    homeDir: '/Users/dev',
    stdin,
    stdout: {
      isTTY: true,
      columns,
      rows,
      write: (text: string) => {
        out.push(text);
        return true;
      },
    } as unknown as PaintFirstFrameInput['stdout'],
    stderr,
    onExit: (listener) => exits.push(listener),
    ...input,
  });
  return { painted, out, errors, raw, exits, stdin, stderr };
}

function fakeTerminal() {
  const calls: string[] = [];
  const terminal = {
    columns: 150,
    write: (data: string) => void calls.push(data),
    clearScreen: () => void calls.push('CLEAR'),
    stop: () => void calls.push('STOP'),
  } as unknown as Terminal;
  return { terminal, calls };
}

describe('first frame', () => {
  it('draws the remembered welcome before the app loads', () => {
    rememberFirstFrame(dataDir, RECORD);
    const { painted, out, raw } = start();
    expect(painted).toBe(true);
    const text = stripAnsi(out.join(''));
    for (const part of [...renderWordmark('dark').map(stripAnsi), 'Acme M3  high', '~/my-shop', '› Ask Aura Code to do anything', '────']) {
      expect(text).toContain(part);
    }
    expect(firstFrameTips()).toHaveLength(3);
    // Keys typed while loading must wait unechoed for the prompt.
    expect(raw).toEqual([true]);
  });

  it('writes the prompt line that every language shares', () => {
    for (const locale of ['en-US', 'ko-KR']) {
      expect(composerText('placeholder', locale)).toBe('Ask Aura Code to do anything');
    }
  });

  it.each<[string, Parameters<typeof start>[0]]>([
    ['arguments', { argv: ['--version'] }],
    ['a profile', { env: { AURA_PROFILE: 'work' } }],
    ['Windows', { platform: 'win32' }],
    ['256 colors', { env: { COLORTERM: undefined } }],
    ['NO_COLOR', { env: { NO_COLOR: '1' } }],
    ['a window it would not fit', { rows: 8 }],
    ['piped input', { stdin: { isTTY: false } as PaintFirstFrameInput['stdin'] }],
  ])('draws nothing with %s', (_name, overrides) => {
    rememberFirstFrame(dataDir, RECORD);
    const { painted, out, raw } = start(overrides);
    expect(painted).toBe(false);
    expect(out).toEqual([]);
    expect(raw).toEqual([]);
  });

  it('draws nothing without a usable record', () => {
    expect(start().painted).toBe(false);
    for (const text of [
      '',
      'null',
      '{}',
      JSON.stringify({ ...RECORD, mode: 'fullscreen' }),
      JSON.stringify({ ...RECORD, colors: { ...colors, text: '\x1b[31m' } }),
    ]) {
      writeFileSync(join(dataDir, 'first-frame.json'), text);
      expect(start().painted, text).toBe(false);
    }
  });

  it('remembers only what the drawing needs and strips terminal controls', () => {
    rememberFirstFrame(dataDir, { ...RECORD, model: 'm\x1b]0;owned\x07' });
    const record = readFirstFrameRecord(dataDir);
    expect(record?.model).not.toMatch(/[\u0000-\u001f]/u);
    expect(Object.keys(record?.colors ?? {})).toHaveLength(7);
  });

  it('gives the terminal back before anything is said on stderr', () => {
    rememberFirstFrame(dataDir, RECORD);
    const { out, errors, raw, stderr } = start();
    out.length = 0;
    stderr.write('Cannot start\n');
    expect(errors).toEqual(['Cannot start\n']);
    expect(raw).toEqual([true, false]);
    expect(out.join('')).toMatch(/^\x1b\[\d+;1H\x1b\[\?25h$/u);
    stderr.write('More\n');
    expect(out).toHaveLength(1);
  });

  it('gives the terminal back when the process exits early', () => {
    rememberFirstFrame(dataDir, RECORD);
    const { exits, raw, out } = start();
    exits.forEach((listener) => listener());
    expect(raw).toEqual([true, false]);
    expect(out.at(-1)).toContain('\x1b[?25h');
  });

  it('lets the app draw over it without clearing the screen first', () => {
    rememberFirstFrame(dataDir, RECORD);
    const early = start();
    const setRawMode = vi.fn();
    const { terminal, calls } = fakeTerminal();
    const adopted = adoptFirstFrame(terminal, { setRawMode } as never);
    adopted.clearScreen();
    adopted.write('\x1b[?1u');
    adopted.write('\x1b[?2026hframe\x1b[?2026l');
    adopted.write('\x1b[?2026hnext\x1b[?2026l');
    adopted.clearScreen();
    expect(calls).toEqual([
      '\x1b[H',
      '\x1b[?1u',
      '\x1b[?2026h\x1b[Jframe\x1b[?2026l',
      '\x1b[?2026hnext\x1b[?2026l',
      'CLEAR',
    ]);
    expect(adopted.columns).toBe(150);

    // Once the app has drawn, exiting must not move its cursor.
    early.out.length = 0;
    early.exits.forEach((listener) => listener());
    expect(early.out).toEqual([]);
    adopted.stop();
    expect(calls.at(-1)).toBe('STOP');
    expect(setRawMode).toHaveBeenCalledWith(false);
  });

  it('leaves the terminal alone when nothing was drawn', () => {
    const { terminal } = fakeTerminal();
    expect(adoptFirstFrame(terminal)).toBe(terminal);
  });
});
