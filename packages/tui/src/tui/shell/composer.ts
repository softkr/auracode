import { GLYPH } from '../theme/glyphs.js';
import { KEY_HINT, keyHints } from '../theme/key-hints.js';
import type { Component } from '../rendering/component.js';
import type { Editor } from '../widgets/editor/editor.js';
import {
  RESTING_LIGHT,
  WELCOME_LIGHT,
  renderHorizon,
  workingLight,
} from './horizon.js';
import { sliceByColumn, stripAnsi, truncateToWidth, visibleWidth } from '../rendering/text.js';
import {
  getTuiThemeSnapshot,
  renderTuiActionHint,
  tuiChalk as chalk,
  tuiColors as colors,
} from '../theme/runtime.js';
import { sanitizeTerminalText } from '../rendering/terminal-text.js';
import type { TuiComposerInputIntent } from '../commands/input-intent.js';
import { composerText } from '../features/composer/copy.js';
import type { TuiSurface } from './chat-layout.js';
import {
  formatTuiKeybinding,
  getDefaultTuiKeybindingRegistry,
  type TuiKeybindingRegistry,
} from './keybindings.js';
import { LOGO_SWEEP } from './welcome/logo.js';
import { TUI_TIPS, selectTuiTipAt, type TuiTip } from './tips.js';

export type TuiComposerMode = 'message' | 'goal' | 'working' | 'follow-up' | 'blocked';

export interface TuiComposerState {
  mode: TuiComposerMode;
  surface: TuiSurface;
  /** Contextual empty-editor placeholder, e.g. the BTW side prompt. */
  placeholder?: string;
  /**
   * Next-message suggestion shown as the empty-editor placeholder; Tab fills it
   * into the composer. Set only when the projection decided it is visible.
   */
  promptSuggestion?: string;
  /** Stable mode label rendered below the editor, separate from the global status rail. */
  contextLabel?: string;
  hint?: string;
  /** Optional discovery content that joins the normal low-priority Tips rotation. */
  contextualTip?: TuiTip;
  /** Semantic emphasis for warnings and in-flight stop hints. */
  hintTone?: 'danger' | 'warning';
  attention?: 'permission' | 'question';
  attachmentCount?: number;
  draftCharacterCount?: number;
  draftLineCount?: number;
  inputIntent?: TuiComposerInputIntent;
  /** The activity line already states the draft label for this moment, so drop the header row. */
  headerHidden?: boolean;
}

export interface TuiComposerOptions {
  readonly imagePreview?: Component;
  readonly supportsShiftEnter?: () => boolean;
  readonly showTips?: boolean;
  readonly now?: () => number;
  readonly tips?: readonly TuiTip[];
  readonly keybindings?: TuiKeybindingRegistry;
  /**
   * Draws the composer as a box with this row inside its lower edge. An empty
   * string omits the row; `undefined` keeps the open layout.
   */
  readonly boxFooter?: (width: number) => string | undefined;
  /** How long the current run's light has been moving; `undefined` while it rests. */
  readonly lightElapsedMs?: () => number | undefined;
}

const HINT_GAP = '   ';
/** A tip leaves the rule at least a third of its row; what Enter does may take all of it. */
const MAX_TIP_SHARE = 2 / 3;
/** A shorter rule reads as a stray mark, so the label then stands alone. */
const MIN_RULE_WIDTH = 4;

export class TuiComposer implements Component {
  constructor(
    private readonly editor: Pick<Editor, 'render' | 'invalidate'> &
      Partial<Pick<Editor, 'getPaddingX'>>,
    private state: TuiComposerState,
    private readonly options: TuiComposerOptions = {},
  ) {}

  setState(state: TuiComposerState): void {
    this.state = state;
  }

  /** The suggestion this composer currently renders, if any. */
  visiblePromptSuggestion(): string | undefined {
    return this.state.promptSuggestion;
  }

  invalidate(): void {
    this.editor.invalidate();
    this.options.imagePreview?.invalidate();
  }

  render(width: number): string[] {
    const safeWidth = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
    if (safeWidth === 0) return [];
    const placeholder =
      this.state.placeholder === undefined
        ? undefined
        : sanitizeTerminalText(this.state.placeholder);
    if (safeWidth <= 2) return [...this.editor.render(safeWidth, placeholder)];

    const boxFooter = this.options.boxFooter?.(Math.max(0, safeWidth - 4));
    if (boxFooter !== undefined) return this.renderBox(safeWidth, boxFooter);
    // The editor's own padding is the gap after the prompt mark, so the draft lines up with the
    // conversation above it.
    const padding = this.editor.getPaddingX?.() ?? 0;
    const markWidth = padding > 0 ? 1 : 2;
    const innerWidth = safeWidth - markWidth;
    const body = this.editor.render(
      innerWidth,
      this.state.promptSuggestion && placeholder
        ? fitPlaceholder(placeholder, innerWidth - 2 * padding)
        : placeholder,
    );
    // The editor frames its rows with two rules. The first becomes the horizon; the second only
    // matters when it says that more rows follow below.
    const hasTop = isEditorBorder(body[0] ?? '');
    const bottom = hasTop ? body.findLastIndex((line, row) => row > 0 && isEditorBorder(line)) : -1;
    const above = hasTop ? editorScrollHint(body[0]) : undefined;
    const label = [
      above ? chalk.hex(colors.muted)(above) : '',
      this.state.headerHidden ? '' : this.renderRuleLabel(innerWidth),
    ]
      .filter(Boolean)
      .join(HINT_GAP);
    let highlightedToken = false;
    const rows = body.flatMap((line, row) => {
      if (hasTop && row === 0) return [];
      if (row === bottom) {
        const below = editorScrollHint(line);
        return below ? [`  ${chalk.hex(colors.muted)(below)}`] : [];
      }
      let content = line;
      if ((bottom < 0 || row < bottom) && !highlightedToken) {
        const decorated = highlightComposerInputToken(content, this.state);
        content = decorated.line;
        highlightedToken = decorated.highlighted;
      }
      const first = row === (hasTop ? 1 : 0);
      const mark = first ? chalk.hex(resolveTuiComposerColor(this.state))(GLYPH.focus) : ' ';
      const prefix = `${mark}${' '.repeat(markWidth - 1)}`;
      return [truncateToWidth(`${prefix}${content}`, safeWidth, chalk.hex(colors.dim)('…'))];
    });
    return [
      ...(this.options.imagePreview?.render(safeWidth) ?? []),
      this.renderRule(safeWidth, label),
      ...rows,
      ...this.renderContextLabel(safeWidth),
    ];
  }

  /** What the draft will do; an ordinary message needs no explanation. */
  private renderRuleLabel(width: number): string {
    if (isOrdinaryDraft(this.state)) return this.renderTip(Math.floor(width * MAX_TIP_SHARE));
    return renderComposerHeader(
      this.state,
      width,
      this.options.supportsShiftEnter?.() === true,
      this.options.keybindings,
      HINT_GAP,
    );
  }

  private renderTip(width: number): string {
    const { state } = this;
    if (
      this.options.showTips === false ||
      (state.surface !== 'conversation' && !state.contextualTip) ||
      (state.draftCharacterCount ?? 0) > 0
    ) {
      return '';
    }
    const tips = this.options.tips ?? TUI_TIPS;
    const tip = selectTuiTipAt(
      this.options.now?.() ?? Date.now(),
      state.contextualTip ? [...tips, state.contextualTip] : tips,
    );
    const text = [tip?.text, tip?.shortText]
      .map((candidate) => sanitizeTerminalText(candidate ?? ''))
      .find((candidate) => candidate && visibleWidth(candidate) <= width);
    return text ? chalk.hex(colors.dim)(text) : '';
  }

  private renderRule(width: number, label: string): string {
    const labelWidth = visibleWidth(label);
    const ruleWidth = labelWidth > 0 ? width - labelWidth - 2 : width;
    if (ruleWidth < MIN_RULE_WIDTH) return truncateToWidth(label, width, '…');
    const tail = labelWidth > 0 ? `  ${label}` : '';
    const { appearance, colorLevel } = getTuiThemeSnapshot();
    const intent = this.state.inputIntent?.kind;
    if (colorLevel < 3) {
      return `${chalk.hex(resolveTuiComposerBorderColor(this.state))('─'.repeat(ruleWidth))}${tail}`;
    }
    const elapsedMs = this.options.lightElapsedMs?.();
    const underLogo = elapsedMs === undefined && this.state.surface === 'welcome';
    const light =
      elapsedMs !== undefined
        ? workingLight(elapsedMs)
        : underLogo
          ? WELCOME_LIGHT
          : RESTING_LIGHT;
    const plain = !intent || intent === 'empty' || intent === 'prompt';
    const resting = appearance === 'light' ? colors.wordmarkShadow : colors.wordmarkHighlight;
    const lit = !plain
      ? resolveTuiComposerColor(this.state)
      : underLogo
        ? LOGO_SWEEP[appearance]
        : resting;
    return `${renderHorizon(ruleWidth, light, { base: colors.border, lit })}${tail}`;
  }

  private renderContextLabel(width: number): string[] {
    const contextLabel = this.state.contextLabel?.trim();
    if (!contextLabel) return [];
    return [
      truncateToWidth(
        `${chalk.hex(colors.dim)('  ')}${chalk.bold.hex(colors.signal)(
          sanitizeTerminalText(contextLabel),
        )}`,
        width,
        chalk.hex(colors.dim)('…'),
      ),
    ];
  }

  /** Single-pane layout: borders carry the draft label and scroll position, rows stay put. */
  private renderBox(width: number, footer: string): string[] {
    const innerWidth = width - 2;
    const paintBorder = chalk.hex(resolveTuiComposerBorderColor(this.state));
    const label = this.state.headerHidden
      ? ''
      : (renderEmptyDraftHint(this.state, innerWidth - 4, this.options.keybindings) ??
        renderComposerHeader(
          this.state,
          innerWidth - 4,
          this.options.supportsShiftEnter?.() === true,
          this.options.keybindings,
        ));
    const rows: string[] = [];
    let borders = 0;
    let highlightedToken = false;
    // The terminal draws unfinished input-method text at the cursor and the app never sees
    // it, so a placeholder there could not make way. The upper border carries it instead.
    for (const line of this.editor.render(innerWidth, '')) {
      // Draft rows start with the editor padding, so a typed rule is not a border.
      if (borders < 2 && stripAnsi(line).startsWith('─') && isEditorBorder(line)) {
        borders += 1;
        const scroll = editorScrollHint(line);
        if (borders === 1) {
          rows.push(renderBoxEdge('╭', '╮', label, scroll, innerWidth, paintBorder));
          continue;
        }
        if (footer) {
          rows.push(
            `${paintBorder('│')} ${padToWidth(footer, innerWidth - 2)} ${paintBorder('│')}`,
          );
        }
        rows.push(renderBoxEdge('╰', '╯', '', scroll, innerWidth, paintBorder));
        continue;
      }
      if (borders !== 1) {
        rows.push(truncateToWidth(` ${line}`, width, chalk.hex(colors.dim)('…')));
        continue;
      }
      let content = line;
      if (!highlightedToken) {
        const decorated = highlightComposerInputToken(content, this.state);
        content = decorated.line;
        highlightedToken = decorated.highlighted;
      }
      rows.push(`${paintBorder('│')}${padToWidth(content, innerWidth)}${paintBorder('│')}`);
    }
    return [
      ...(this.options.imagePreview?.render(width) ?? []),
      ...rows,
      ...this.renderContextLabel(width),
    ];
  }
}

/** What to type, while nothing is typed, attached or announced. */
function renderEmptyDraftHint(
  state: TuiComposerState,
  width: number,
  keybindings: TuiKeybindingRegistry = getDefaultTuiKeybindingRegistry(),
): string | undefined {
  if (
    state.mode !== 'message' ||
    (state.surface !== 'conversation' && state.placeholder === undefined) ||
    state.hint?.trim() ||
    state.attachmentCount ||
    state.draftCharacterCount ||
    (state.inputIntent?.kind ?? 'empty') !== 'empty'
  ) {
    return undefined;
  }
  const text = sanitizeTerminalText(state.placeholder ?? composerText('placeholder'));
  const accept = state.promptSuggestion
    ? `${chalk.hex(colors.dim)(' · ')}${renderTuiActionHint(`${formatTuiKeybinding('tui.input.tab', keybindings)} accept`)}`
    : '';
  return `${chalk.hex(colors.muted)(fitPlaceholder(text, width - visibleWidth(accept)))}${accept}`;
}

function renderBoxEdge(
  left: string,
  right: string,
  label: string,
  scroll: string | undefined,
  width: number,
  paint: (text: string) => string,
): string {
  const start = label ? `${paint('─')} ${label} ` : '';
  const end = scroll ? ` ${chalk.hex(colors.muted)(scroll)} ${paint('─')}` : '';
  const shownEnd = visibleWidth(start) + visibleWidth(end) <= width ? end : '';
  const rule = Math.max(0, width - visibleWidth(start) - visibleWidth(shownEnd));
  return `${paint(left)}${start}${paint('─'.repeat(rule))}${shownEnd}${paint(right)}`;
}

function padToWidth(line: string, width: number): string {
  const fitted = visibleWidth(line) > width ? truncateToWidth(line, width, '…') : line;
  return `${fitted}${' '.repeat(Math.max(0, width - visibleWidth(fitted)))}`;
}

/** A plain message that needs no word about what Enter does. */
function isOrdinaryDraft(state: TuiComposerState): boolean {
  const intent = state.inputIntent?.kind ?? 'empty';
  return (
    state.mode === 'message' &&
    !state.hint?.trim() &&
    !state.promptSuggestion &&
    !state.attachmentCount &&
    (intent === 'empty' || intent === 'prompt') &&
    (state.draftLineCount ?? 0) <= 1 &&
    (state.draftCharacterCount ?? 0) <= 1_000
  );
}

function editorScrollHint(line: string | undefined): string | undefined {
  return /[↑↓] \d+ more/u.exec(stripAnsi(line ?? ''))?.[0];
}

/** A suggestion wider than the editor ends in an ellipsis instead of being cut silently. */
function fitPlaceholder(text: string, width: number): string {
  if (width <= 0 || visibleWidth(text) <= width) return text;
  return truncateToWidth(text, width, '…');
}

function isEditorBorder(line: string): boolean {
  const plain = stripAnsi(line).trim();
  if (/^─+$/u.test(plain)) return true;
  if (/^─── [↑↓] \d+ more ─*$/u.test(plain)) return true;
  if (!plain.endsWith('...')) return false;
  const truncated = plain.slice(0, -3);
  return (
    /^─{0,3}$/u.test(truncated) ||
    /^─── ?$/u.test(truncated) ||
    /^─── [↑↓](?: \d+(?: m(?:o(?:r(?:e)?)?)?)?)? ?$/u.test(truncated)
  );
}

function renderComposerHeader(
  state: TuiComposerState,
  width: number,
  supportsShiftEnter: boolean,
  keybindings: TuiKeybindingRegistry | undefined,
  separator = ' · ',
): string {
  const labels = composerLabels(state, supportsShiftEnter, keybindings);
  const label = labels.find((candidate) => visibleWidth(candidate) <= width) ?? labels.at(-1) ?? '';
  const color = resolveTuiComposerColor(state);
  const [title = '', ...detailParts] = label.split(' · ');
  return [
    chalk.bold.hex(color)(title),
    ...detailParts.map((part) => renderTuiActionHint(part)),
  ].join(chalk.hex(colors.dim)(separator));
}

function composerLabels(
  state: TuiComposerState,
  supportsShiftEnter: boolean,
  keybindings: TuiKeybindingRegistry = getDefaultTuiKeybindingRegistry(),
): readonly string[] {
  const attachment = formatAttachmentCount(state.attachmentCount);
  const hint = state.hint?.trim();
  if (hint) return [sanitizeTerminalText(hint)];
  if (state.mode === 'blocked') {
    return state.attention === 'question'
      ? ['Reply required · choose an answer', 'Reply required']
      : ['Reply required · choose an action', 'Reply required'];
  }
  const submit = formatTuiKeybinding('tui.input.submit', keybindings);
  if (state.mode === 'goal') {
    if (attachment) {
      return [`Goal · ${attachment} · ${submit} start`, `Goal · ${submit} start`, 'Goal'];
    }
    return [keyHints('Goal', `${submit} start`, KEY_HINT.cancel), `Goal · ${submit} start`, 'Goal'];
  }
  const inputIntent = state.inputIntent;
  // Run controls (steer, interrupt) live on the activity line; this row only explains the draft.
  if (state.mode === 'follow-up') {
    const steer = formatTuiKeybinding('run.submit-guidance', keybindings);
    const queue = formatTuiKeybinding('run.queue-draft', keybindings);
    if (inputIntent && inputIntent.kind !== 'empty') {
      return composerInputIntentLabels(inputIntent, attachment, supportsShiftEnter, keybindings, {
        steer,
        queue,
      });
    }
    if (attachment) {
      return [
        `Message · ${attachment} · ${steer} steer · ${queue} queue`,
        `Message · ${steer} steer · ${queue} queue`,
        `${steer} steer · ${queue} queue`,
        `${queue} queue`,
        'Message',
      ];
    }
    return [
      `Message · ${steer} steer · ${queue} queue`,
      `${steer} steer · ${queue} queue`,
      `${queue} queue`,
      'Message',
    ];
  }
  if (state.mode === 'working') {
    return ['Working'];
  }
  const longDraft = (state.draftLineCount ?? 0) > 1 || (state.draftCharacterCount ?? 0) > 1_000;
  if (longDraft) {
    const edit = formatTuiKeybinding('composer.external-editor', keybindings);
    return [
      `Long draft · ${edit} edit · ${submit} send`,
      `Long draft · ${edit} edit`,
      'Long draft',
    ];
  }
  if (inputIntent && inputIntent.kind !== 'empty') {
    return composerInputIntentLabels(inputIntent, attachment, supportsShiftEnter, keybindings);
  }
  if (attachment) {
    return [`${attachment} · ${submit} send`, attachment, 'Message'];
  }
  if (state.surface === 'welcome') {
    return ['Start · @ file or Plugin · / autocomplete', 'Start below'];
  }
  if (state.promptSuggestion) {
    const accept = `${formatTuiKeybinding('tui.input.tab', keybindings)} accept`;
    return [`Suggested next message · ${accept}`, `Suggestion · ${accept}`, accept];
  }
  const newline = composerNewlineKeybinding(supportsShiftEnter, keybindings);
  return [`Message · ${submit} send · ${newline} newline`, `Message · ${submit} send`, 'Message'];
}

function composerNewlineKeybinding(
  supportsShiftEnter: boolean,
  keybindings: TuiKeybindingRegistry,
): string {
  const keys = keybindings.keys('tui.input.newLine');
  if (keys.length === 2 && keys[0] === 'shift+enter' && keys[1] === 'ctrl+j') {
    return keybindings.format(supportsShiftEnter ? 'shift+enter' : 'ctrl+j');
  }
  return formatTuiKeybinding('tui.input.newLine', keybindings);
}

function composerInputIntentLabels(
  intent: TuiComposerInputIntent,
  attachment: string | undefined,
  supportsShiftEnter: boolean,
  keybindings: TuiKeybindingRegistry,
  followUp?: { readonly steer: string; readonly queue: string },
): readonly string[] {
  const intentKind = intent.kind;
  if (intentKind === 'empty') return ['Message'];
  const presentation = COMPOSER_INPUT_INTENT_PRESENTATION[intentKind];
  const attachmentPart = attachment ? ` · ${attachment}` : '';
  const detailedTitle = `${presentation.title}${presentation.qualifier ? ` · ${presentation.qualifier}` : ''}`;
  const detailedSubject = `${detailedTitle}${attachmentPart}`;
  const compactSubject = `${presentation.title}${attachmentPart}`;
  if (followUp && presentation.action !== 'run') {
    return [
      `${detailedSubject} · ${followUp.steer} steer · ${followUp.queue} queue`,
      `${presentation.title} · ${followUp.steer} steer · ${followUp.queue} queue`,
      `${followUp.steer} steer · ${followUp.queue} queue`,
      `${followUp.queue} queue`,
      presentation.title,
    ];
  }
  const submit = formatTuiKeybinding('tui.input.submit', keybindings);
  if (presentation.action === 'send') {
    const newline = composerNewlineKeybinding(supportsShiftEnter, keybindings);
    return [
      `${detailedSubject} · ${submit} send · ${newline} newline`,
      `${compactSubject} · ${submit} send`,
      presentation.title,
    ];
  }
  return [
    `${detailedSubject} · ${submit} ${presentation.action}`,
    `${compactSubject} · ${submit} ${presentation.action}`,
    presentation.title,
  ];
}

type NonEmptyTuiComposerInputIntentKind = Exclude<TuiComposerInputIntent['kind'], 'empty'>;

interface TuiComposerInputIntentPresentation {
  readonly title: string;
  readonly qualifier?: string;
  readonly action: 'send' | 'run' | 'invoke';
  readonly color: 'signal' | 'accent' | 'orbit' | 'warning';
}

const COMPOSER_INPUT_INTENT_PRESENTATION: Readonly<
  Record<NonEmptyTuiComposerInputIntentKind, TuiComposerInputIntentPresentation>
> = {
  prompt: { title: 'Prompt', action: 'send', color: 'signal' },
  bash: { title: 'Shell', action: 'run', color: 'warning' },
  command: { title: 'Command', action: 'run', color: 'accent' },
  'command-arguments': {
    title: 'Command',
    qualifier: 'arguments',
    action: 'run',
    color: 'accent',
  },
  skill: { title: 'Skill', action: 'invoke', color: 'orbit' },
  'skill-instructions': {
    title: 'Skill',
    qualifier: 'instructions',
    action: 'invoke',
    color: 'orbit',
  },
};

function formatAttachmentCount(count: number | undefined): string | undefined {
  if (!count) return undefined;
  return `${count} attachment${count === 1 ? '' : 's'}`;
}

export function resolveTuiComposerColor(state: TuiComposerState): string {
  if (state.hintTone === 'danger') return colors.error;
  if (state.hintTone === 'warning') return colors.warning;
  if (state.mode === 'blocked' && state.attention === 'permission') return colors.warning;
  if (state.mode === 'goal') return colors.orbit;
  const inputIntent = state.inputIntent;
  if (inputIntent && inputIntent.kind !== 'empty') {
    return colors[COMPOSER_INPUT_INTENT_PRESENTATION[inputIntent.kind].color];
  }
  return colors.signal;
}

export function resolveTuiComposerBorderColor(state: TuiComposerState): string {
  if (state.inputIntent?.kind === 'empty' || !state.inputIntent) return colors.line;
  return resolveTuiComposerColor(state);
}

function highlightComposerInputToken(
  line: string,
  state: TuiComposerState,
): { readonly line: string; readonly highlighted: boolean } {
  const token = state.inputIntent?.token;
  if (!token) return { line, highlighted: false };
  const plain = stripAnsi(line);
  const tokenIndex = plain.indexOf(token);
  if (tokenIndex < 0) return { line, highlighted: false };
  const start = visibleWidth(plain.slice(0, tokenIndex));
  const tokenWidth = visibleWidth(token);
  const width = visibleWidth(line);
  const before = sliceByColumn(line, 0, start, true);
  const highlighted = sliceByColumn(line, start, tokenWidth, true);
  const after = sliceByColumn(
    line,
    start + tokenWidth,
    Math.max(0, width - start - tokenWidth),
    true,
  );
  return {
    line: `${before}${chalk.bold.hex(resolveTuiComposerColor(state))(highlighted)}${after}`,
    highlighted: true,
  };
}
