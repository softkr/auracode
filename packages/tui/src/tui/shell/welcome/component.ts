import type { Component } from '../../rendering/component.js';
import { sanitizeTerminalText } from '../../rendering/terminal-text.js';
import { truncateToWidth, visibleWidth } from '../../rendering/text.js';
import {
  getTuiThemeSnapshot,
  tuiChalk as chalk,
  tuiColors as colors,
} from '../../theme/runtime.js';
import { TUI_PROVIDER_REQUIRED_STATUS, type TuiShellState } from '../contracts.js';
import { fitLine, normalizeWidth } from '../frame.js';
import { formatTuiKeybinding, type TuiKeybindingRegistry } from '../keybindings.js';
import {
  AURA_CODE_WELCOME_DESIGN,
  AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT,
  type TuiWelcomeTip,
} from './design.js';
import {
  composeWelcomeFrame,
  welcomeShowsJar,
  type WelcomeFrame,
  type WelcomePaint,
} from './frame.js';
import { renderMoonJar } from './moon-jar.js';

export interface TuiWelcomeContent {
  readonly tips?: readonly TuiWelcomeTip[];
  /** One line about a new version, shown only on the first run after an update. */
  readonly news?: string;
  /** Model shown until the runtime reports the selected one. */
  readonly rememberedModel?: { readonly model: string; readonly effort?: string };
  readonly rows?: () => number;
}

const PAINT: WelcomePaint = {
  text: (role, value, bold) => {
    const color = role === 'brand' ? colors.brand : colors[role];
    return (bold ? chalk.bold : chalk).hex(color)(value);
  },
  width: visibleWidth,
  truncate: (value, width) => truncateToWidth(value, width, '…'),
};

export class TuiWelcome implements Component {
  /** What the banner said when the conversation began; native scrollback cannot follow changes. */
  private banner: { readonly state: TuiShellState; readonly jar: boolean } | undefined;

  constructor(
    private state: TuiShellState,
    private readonly keybindings?: TuiKeybindingRegistry,
    private readonly content: TuiWelcomeContent = {},
  ) {}

  /** Model on display, for the next start's first frame. */
  shownModel(): { readonly model?: string; readonly effort?: string } {
    const { model, effort } = this.state;
    return model ? { model, effort } : (this.content.rememberedModel ?? {});
  }

  setState(state: TuiShellState): void {
    this.state = state;
  }

  invalidate(): void {}

  render(width: number): string[] {
    return this.renderViewport(width, Number.POSITIVE_INFINITY);
  }

  renderViewport(width: number, height: number): string[] {
    this.banner = undefined;
    return this.renderFrame(this.state, width, height, this.showsJar(width));
  }

  /**
   * Static banner above a conversation. In regular mode it becomes native
   * scrollback, so it keeps what the welcome showed when the conversation
   * began; the conversation footer shows live notices through renderPreludeNotice().
   */
  renderPrelude(width: number): string[] {
    this.banner ??= { state: this.state, jar: this.showsJar(width) };
    const { state, jar } = this.banner;
    return this.renderFrame(
      { ...state, accountStatus: undefined, runtimeStatus: 'ready' },
      width,
      Number.POSITIVE_INFINITY,
      jar && welcomeShowsJar(width, Number.POSITIVE_INFINITY),
    );
  }

  /** Live account notice for the conversation footer; empty when nothing needs action. */
  renderPreludeNotice(width: number): string[] {
    const safeWidth = normalizeWidth(width);
    const message = resolveAccountNotice(this.state);
    if (!message || safeWidth === 0) return [];
    return [fitLine(`  ${chalk.hex(colors.warning)(message)}`, safeWidth)];
  }

  private showsJar(width: number): boolean {
    return welcomeShowsJar(normalizeWidth(width), this.content.rows?.() ?? 40);
  }

  private renderFrame(
    state: TuiShellState,
    width: number,
    height: number,
    jar: boolean,
  ): string[] {
    const { appearance, colorLevel } = getTuiThemeSnapshot();
    const model = state.model
      ? { model: state.model, effort: state.effort }
      : this.content.rememberedModel;
    const tips = this.content.tips?.length
      ? this.content.tips
      : AURA_CODE_WELCOME_DESIGN.defaultTips;
    const notice = resolveNotice(state);
    const frame: WelcomeFrame = {
      width: normalizeWidth(width),
      height,
      ...(jar && colorLevel === 3
        ? {
            jar: renderMoonJar({
              appearance,
              highlight: colors.wordmarkHighlight,
              shadow: colors.wordmarkShadow,
            }),
          }
        : {}),
      ...(model ? { model: sanitizeTerminalText(model.model) } : {}),
      ...(model?.effort ? { effort: sanitizeTerminalText(model.effort) } : {}),
      folder: sanitizeTerminalText(shortenHome(state.workspace, state.homeDir)),
      tips: this.resolveTips(tips),
      ...(notice ? { notice } : {}),
      ...(this.content.news ? { news: this.content.news } : {}),
    };
    return composeWelcomeFrame(frame, PAINT).map((line) => fitLine(line, frame.width));
  }

  private resolveTips(tips: readonly TuiWelcomeTip[]): readonly TuiWelcomeTip[] {
    return tips.slice(0, AURA_CODE_WELCOME_DESIGN.tipCount).map(({ key, text }) => ({
      key: key.replaceAll(
        AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT,
        formatTuiKeybinding('composer.paste-image', this.keybindings),
      ),
      text,
    }));
  }
}

export function shortenHome(folder: string, homeDir: string | undefined): string {
  if (!homeDir) return folder;
  if (folder === homeDir) return '~';
  return folder.startsWith(`${homeDir}/`) || folder.startsWith(`${homeDir}\\`)
    ? `~${folder.slice(homeDir.length)}`
    : folder;
}

function resolveAccountNotice(state: TuiShellState): string | undefined {
  if (state.accountStatus === TUI_PROVIDER_REQUIRED_STATUS) return state.accountStatus;
  if (state.accountStatus === 'Connected with warnings') {
    return 'Setup warning. Check /provider or /status for details.';
  }
  return state.accountStatus === 'Provider unavailable'
    ? 'Provider unavailable. Check /status for details.'
    : undefined;
}

/** Only what needs attention; a working setup says nothing. */
function resolveNotice(state: TuiShellState): WelcomeFrame['notice'] {
  if (state.runtimeStatus === 'error') {
    return { text: 'Aura Code hit an error. Check /status for details.', role: 'error' };
  }
  const account = resolveAccountNotice(state);
  if (account) return { text: account, role: 'warning' };
  return state.runtimeStatus === 'offline' ? { text: 'Offline', role: 'warning' } : undefined;
}
