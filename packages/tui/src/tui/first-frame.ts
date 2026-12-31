/**
 * Draws the welcome before the app has loaded, so `aura` answers within a few milliseconds.
 *
 * The app remembers what its welcome looked like (`rememberFirstFrame`). The next start draws the
 * same thing at the same place (`paintFirstFrame`), and the app's own first frame replaces it
 * without clearing the screen in between (`adoptFirstFrame`). When anything is uncertain, such as
 * arguments, a profile or a terminal without true color, nothing is drawn early.
 *
 * The entry file loads this module first. Import nothing here that pulls in the app.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Terminal, TuiMode } from './engine/public.js';
import { detectTerminalCapabilities } from './platform/terminal-capabilities.js';
import { COMPOSER_COPY } from './features/composer/copy.en.js';
import { renderHorizon, WELCOME_LIGHT } from './shell/horizon.js';
import { resolveTuiLayoutPolicy } from './shell/layout-policy.js';
import {
  AURA_CODE_WELCOME_DESIGN,
  AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT,
  type TuiWelcomeTip,
} from './shell/welcome/design.js';
import { composeWelcomeFrame, welcomeShowsLogo } from './shell/welcome/frame.js';
import { LOGO_SWEEP, renderLogo } from './shell/welcome/logo.js';
import { renderWordmark } from './shell/welcome/wordmark.js';
import { parseHex, trueColor } from './theme/tone.js';

const RECORD_FILE = 'first-frame.json';
const COLOR_NAMES = [
  'text',
  'muted',
  'dim',
  'brand',
  'border',
  'wordmarkHighlight',
  'wordmarkShadow',
] as const;
const BEGIN_FRAME = '\x1b[?2026h';

export interface FirstFrameRecord {
  readonly version: string;
  readonly mode: TuiMode;
  readonly appearance: 'dark' | 'light';
  readonly colors: Readonly<Record<(typeof COLOR_NAMES)[number], string>>;
  readonly model?: string;
  readonly effort?: string;
}

interface PaintedFrame {
  readonly tips: readonly TuiWelcomeTip[];
  /** Gives the terminal back as it was, with the cursor below what was drawn. */
  release(): void;
  /** The app has drawn over it; nothing is left to give back. */
  settle(): void;
}

let painted: PaintedFrame | undefined;

export interface PaintFirstFrameInput {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly platform: NodeJS.Platform;
  readonly cwd: string;
  readonly homeDir: string;
  readonly stdin: Pick<NodeJS.ReadStream, 'isTTY' | 'setRawMode'>;
  readonly stdout: Pick<NodeJS.WriteStream, 'isTTY' | 'columns' | 'rows' | 'write'> & {
    getColorDepth?(env?: object): number;
  };
  readonly stderr: Pick<NodeJS.WriteStream, 'write'>;
  readonly onExit: (listener: () => void) => void;
}

export function paintFirstFrame(input: PaintFirstFrameInput = processInput()): boolean {
  const { env, stdout, stdin } = input;
  if (input.argv.length > 0 || input.platform === 'win32') return false;
  if (!stdin.isTTY || !stdout.isTTY || env.AURA_PROFILE || env.__MAVIS_RUNTIME_MANAGED) return false;
  const columns = stdout.columns ?? 0;
  const rows = stdout.rows ?? 0;
  const capabilities = detectTerminalCapabilities({
    platform: input.platform,
    isTTY: true,
    env,
    colorDepth: stdout.getColorDepth?.(env),
  });
  if (capabilities.colorLevel !== 3) return false;
  const dataDir =
    env.AURA_DATA_DIR?.trim() || env.MAVIS_DATA_DIR?.trim() || join(input.homeDir, '.aura');
  const record = readFirstFrameRecord(dataDir);
  if (!record || record.mode !== 'regular') return false;

  const tips = pickTips();
  const lines = composeFirstFrame(record, { ...input, columns, rows, tips });
  if (lines.length >= rows) return false;

  let open = true;
  const writeError = input.stderr.write;
  const release = (): void => {
    if (!open) return;
    open = false;
    input.stderr.write = writeError;
    stdin.setRawMode?.(false);
    stdout.write(`\x1b[${lines.length + 1};1H\x1b[?25h`);
    painted = undefined;
  };
  painted = {
    tips,
    release,
    settle: () => {
      open = false;
      input.stderr.write = writeError;
      painted = undefined;
    },
  };
  // Keys typed from here on wait in the terminal's buffer, unechoed, for the prompt to open.
  stdin.setRawMode?.(true);
  stdout.write(`\x1b[?25l\x1b[2J\x1b[H${lines.join('\r\n')}\x1b[H`);
  // Anything said before the app is up belongs below the drawing, on a normal terminal.
  input.stderr.write = ((...args: Parameters<typeof writeError>) => {
    release();
    return writeError.apply(input.stderr, args);
  }) as typeof writeError;
  input.onExit(release);
  return true;
}

/** The tips already on screen, so the app shows the same ones. */
export function firstFrameTips(): readonly TuiWelcomeTip[] | undefined {
  return painted?.tips;
}

/** Drops the early drawing, for a start that turns out to need another screen. */
export function releaseFirstFrame(): void {
  painted?.release();
}

/**
 * Lets the app draw over the early frame. Its opening clear becomes a move to the top, and the
 * leftovers are erased inside its first synchronized frame, so the screen never flashes.
 */
export function adoptFirstFrame(
  terminal: Terminal,
  stdin: Pick<NodeJS.ReadStream, 'setRawMode'> = process.stdin,
): Terminal {
  if (!painted) return terminal;
  let waiting = true;
  let armed = false;
  return new Proxy(terminal, {
    get(target, property) {
      if (property === 'clearScreen' && waiting) {
        return () => {
          waiting = false;
          armed = true;
          target.write('\x1b[H');
        };
      }
      if (property === 'write' && armed) {
        return (data: string) => {
          if (!armed || !data.includes(BEGIN_FRAME)) return target.write(data);
          armed = false;
          painted?.settle();
          return target.write(data.replace(BEGIN_FRAME, `${BEGIN_FRAME}\x1b[J`));
        };
      }
      if (property === 'stop') {
        // The terminal restores the raw mode it found, which was already ours.
        return () => {
          target.stop();
          stdin.setRawMode?.(false);
        };
      }
      const value = Reflect.get(target, property, target) as unknown;
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

function composeFirstFrame(
  record: FirstFrameRecord,
  screen: {
    readonly columns: number;
    readonly rows: number;
    readonly cwd: string;
    readonly homeDir: string;
    readonly tips: readonly TuiWelcomeTip[];
  },
): string[] {
  const { columns, rows } = screen;
  const { colors } = record;
  const padding = resolveTuiLayoutPolicy(columns, rows).horizontalPadding;
  const width = Math.max(1, columns - padding * 2);
  const inset = ' '.repeat(padding);
  const pen = (hex: string, value: string) => `${trueColor(parseHex(hex))}${value}\x1b[39m`;
  const welcome = composeWelcomeFrame(
    {
      width,
      height: Number.POSITIVE_INFINITY,
      ...(welcomeShowsLogo(width, rows)
        ? { logo: renderLogo(record.appearance), wordmark: renderWordmark(record.appearance) }
        : {}),
      ...(record.model ? { model: record.model } : {}),
      ...(record.effort ? { effort: record.effort } : {}),
      folder: plainText(
        screen.cwd === screen.homeDir
          ? '~'
          : screen.cwd.startsWith(`${screen.homeDir}/`)
            ? `~${screen.cwd.slice(screen.homeDir.length)}`
            : screen.cwd,
      ),
      tips: screen.tips,
    },
    {
      text: (role, value, bold) => {
        const styled = pen(role === 'warning' || role === 'error' ? colors.text : colors[role], value);
        return bold ? `\x1b[1m${styled}\x1b[22m` : styled;
      },
      width: displayWidth,
      truncate: (value, limit) => {
        if (displayWidth(value) <= limit) return value;
        let cut = '';
        for (const char of value) {
          if (displayWidth(cut + char) > limit - 1) break;
          cut += char;
        }
        return `${cut}…`;
      },
    },
  );
  // Every language shares this line, so the localized copy need not load.
  const [first = ' ', ...rest] = COMPOSER_COPY.placeholder;
  return [
    ...welcome,
    renderHorizon(width, WELCOME_LIGHT, {
      base: colors.border,
      lit: LOGO_SWEEP[record.appearance],
    }),
    `${pen(colors.brand, '› ')}\x1b[7m${pen(colors.dim, first)}\x1b[27m${pen(colors.dim, rest.join(''))}`,
  ].map((line) => (line ? `${inset}${line}` : line));
}

/** Tips that read the same before the key bindings are known. */
function pickTips(): readonly TuiWelcomeTip[] {
  const pool = AURA_CODE_WELCOME_DESIGN.tipPool.filter(
    ({ key }) => key !== AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT,
  );
  const picked: TuiWelcomeTip[] = [];
  while (picked.length < AURA_CODE_WELCOME_DESIGN.tipCount && pool.length > 0) {
    picked.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  }
  return picked;
}

export function readFirstFrameRecord(dataDir: string): FirstFrameRecord | undefined {
  try {
    const value = JSON.parse(readFileSync(join(dataDir, RECORD_FILE), 'utf8')) as Partial<FirstFrameRecord>;
    const { version, mode, appearance, colors, model, effort } = value;
    if (typeof version !== 'string' || (mode !== 'regular' && mode !== 'fullscreen')) return undefined;
    if (appearance !== 'dark' && appearance !== 'light') return undefined;
    if (!COLOR_NAMES.every((name) => /^#[0-9a-f]{6}$/iu.test(colors?.[name] ?? ''))) return undefined;
    return {
      version,
      mode,
      appearance,
      colors: colors as FirstFrameRecord['colors'],
      ...(typeof model === 'string' && model ? { model: plainText(model) } : {}),
      ...(typeof effort === 'string' && effort ? { effort: plainText(effort) } : {}),
    };
  } catch {
    return undefined;
  }
}

/** Best effort: without the record the next start simply waits for the app. */
export function rememberFirstFrame(
  dataDir: string,
  frame: Omit<FirstFrameRecord, 'colors'> & { readonly colors: FirstFrameRecord['colors'] },
): void {
  const colors = Object.fromEntries(COLOR_NAMES.map((name) => [name, frame.colors[name]]));
  const next = `${JSON.stringify({ ...frame, colors }, undefined, 2)}\n`;
  const file = join(dataDir, RECORD_FILE);
  try {
    if (readFileSync(file, 'utf8') === next) return;
  } catch {
    // Not written yet.
  }
  try {
    writeFileSync(file, next, { mode: 0o600 });
  } catch {
    // A read-only data directory must not disturb the session.
  }
}

function plainText(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f-\u009f]/gu, '');
}

function displayWidth(value: string): number {
  const { Bun: bun } = globalThis as { Bun?: { stringWidth?(value: string): number } };
  return bun?.stringWidth?.(value) ?? [...value].length;
}

function processInput(): PaintFirstFrameInput {
  return {
    argv: process.argv.slice(2),
    env: process.env,
    platform: process.platform,
    cwd: process.cwd(),
    homeDir: homedir(),
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    onExit: (listener) => void process.once('exit', listener),
  };
}
