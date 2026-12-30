import {
  formatTuiPermissionMode,
  formatTuiPermissionModeCompact,
  isDangerousTuiPermissionMode,
  TUI_PERMISSION_CHOICES,
  type TuiPermissionChoice,
} from '../../../application/permission-mode.js';
import { getKeybindings, matchesKey } from '../../engine/public.js';
import type { Component } from '../../rendering/component.js';
import { truncateToWidth, visibleWidth } from '../../rendering/text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../../theme/runtime.js';
import { questionnaireFrameContentWidth, renderQuestionnaireFrame } from './decision-frame.js';

type VisiblePermissionMode = (typeof TUI_PERMISSION_CHOICES)[number];

const PERMISSION_MODE_DESCRIPTIONS: Record<VisiblePermissionMode, string> = {
  default: 'Confirm sensitive actions',
  auto: 'Ask only when risk is high',
  bypassPermissions: 'Run without confirmation',
  autonomous: 'Never stop to ask, until you quit',
};

const LABEL_WIDTH = Math.max(
  ...TUI_PERMISSION_CHOICES.map((mode) => formatTuiPermissionModeCompact(mode).length),
);

export class TuiPermissionModePicker implements Component {
  private selectedIndex: number;

  constructor(
    private readonly currentMode: TuiPermissionChoice,
    private readonly onSelect: (mode: TuiPermissionChoice) => void,
    private readonly onCancel: () => void,
    private readonly requestRender: () => void = () => undefined,
  ) {
    const currentIndex = TUI_PERMISSION_CHOICES.indexOf(
      currentMode as VisiblePermissionMode,
    );
    this.selectedIndex = currentIndex >= 0 ? currentIndex : 0;
  }

  handleInput(data: string): void {
    if (matchesKey(data, 'up')) {
      this.selectedIndex =
        this.selectedIndex === 0
          ? TUI_PERMISSION_CHOICES.length - 1
          : this.selectedIndex - 1;
      this.requestRender();
      return;
    }
    if (matchesKey(data, 'down')) {
      this.selectedIndex = (this.selectedIndex + 1) % TUI_PERMISSION_CHOICES.length;
      this.requestRender();
      return;
    }
    if (/^[1-4]$/u.test(data)) {
      const mode = TUI_PERMISSION_CHOICES[Number(data) - 1];
      if (mode) this.onSelect(mode);
      return;
    }
    if (matchesKey(data, 'enter')) {
      const mode = TUI_PERMISSION_CHOICES[this.selectedIndex];
      if (mode) this.onSelect(mode);
      return;
    }
    if (getKeybindings().matches(data, 'tui.select.cancel')) this.onCancel();
  }

  invalidate(): void {}

  render(width: number): string[] {
    const safeWidth = Math.max(0, Math.floor(width));
    if (safeWidth === 0) return [];
    const contentWidth = questionnaireFrameContentWidth(safeWidth);
    const compact = contentWidth < 56;
    const currentMode = formatTuiPermissionMode(this.currentMode);
    return renderQuestionnaireFrame(
      {
        title: safeWidth < 42 ? `Permission · ${currentMode}` : 'Permission',
        ...(safeWidth >= 42 ? { meta: `Current · ${currentMode}` } : {}),
        body: [
          chalk.hex(colors.muted)(
            compact ? 'Choose a tool access policy.' : 'Choose how Aura Code handles tool access.',
          ),
          '',
          ...TUI_PERMISSION_CHOICES.flatMap((mode, index) =>
            renderMode(mode, {
              active: mode === this.currentMode,
              focused: index === this.selectedIndex,
              compact,
              width: contentWidth,
            }),
          ),
        ],
        footer:
          safeWidth < 42 ? '↑/↓ move · Enter · Esc back' : '↑/↓ select · Enter apply · Esc cancel',
      },
      safeWidth,
      'signal',
    );
  }
}

function renderMode(
  mode: VisiblePermissionMode,
  options: {
    readonly active: boolean;
    readonly focused: boolean;
    readonly compact: boolean;
    readonly width: number;
  },
): string[] {
  const prefix = options.focused ? chalk.bold.hex(colors.signal)('›') : ' ';
  const labelColor = options.focused
    ? colors.signal
    : isDangerousTuiPermissionMode(mode)
      ? colors.error
      : colors.text;
  const label = (options.focused ? chalk.bold : chalk).hex(labelColor)(
    formatTuiPermissionModeCompact(mode).padEnd(LABEL_WIDTH),
  );
  const status = [
    isDangerousTuiPermissionMode(mode) ? chalk.hex(colors.error)('⚠') : '',
    options.active ? chalk.hex(colors.signal)('● active') : '',
  ]
    .filter(Boolean)
    .join(' ');
  const description = chalk.hex(colors.muted)(PERMISSION_MODE_DESCRIPTIONS[mode]);
  const heading = `${prefix} ${label}`;

  if (options.compact) {
    return [
      fitWithRightMeta(heading, status, options.width),
      truncateToWidth(`  ${description}`, options.width, ''),
    ];
  }
  return [fitWithRightMeta(`${heading}  ${description}`, status, options.width)];
}

function fitWithRightMeta(content: string, meta: string, width: number): string {
  if (!meta) return truncateToWidth(content, width, '');
  const gap = width - visibleWidth(content) - visibleWidth(meta);
  if (gap >= 2) return `${content}${' '.repeat(gap)}${meta}`;
  const contentWidth = Math.max(0, width - visibleWidth(meta) - 2);
  return `${truncateToWidth(content, contentWidth, '')}  ${meta}`;
}
