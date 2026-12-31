import { renderPanelFrame } from '../../widgets/panel-frame.js';
import { GLYPH } from '../../theme/glyphs.js';
import { KEY_HINT, keyHints } from '../../theme/key-hints.js';
import { matchesKey } from '../../engine/public.js';
import type { Component, Focusable } from '../../rendering/component.js';
import { tuiChalk as chalk, tuiColors as colors } from '../../theme/runtime.js';
import type { TuiPausedQueueSendIntent } from '../../../runtime/port.js';

type Decision = TuiPausedQueueSendIntent | 'cancel';
const choices: readonly { value: Decision; label: string }[] = [
  { value: 'paused-queue-keep', label: 'Send this message first, then continue the queue' },
  { value: 'paused-queue-clear', label: 'Clear my queued messages and send this message' },
  { value: 'cancel', label: 'Keep my draft' },
];

export class TuiPausedQueueSendPanel implements Component, Focusable {
  focused = false;
  private selectedIndex = 0;
  private disposed = false;

  constructor(
    private readonly options: {
      readonly pendingCount: number;
      readonly onDecision: (decision: Decision) => void;
      readonly requestRender: () => void;
    },
  ) {}

  handleInput(data: string): void {
    if (this.disposed) return;
    if (matchesKey(data, 'escape') || matchesKey(data, 'ctrl+c')) this.options.onDecision('cancel');
    else if (matchesKey(data, 'enter'))
      this.options.onDecision(choices[this.selectedIndex]?.value ?? 'cancel');
    else if (matchesKey(data, 'up')) this.selectedIndex = Math.max(0, this.selectedIndex - 1);
    else if (matchesKey(data, 'down'))
      this.selectedIndex = Math.min(choices.length - 1, this.selectedIndex + 1);
    this.options.requestRender();
  }

  render(width: number): string[] {
    const body = [
      'How should this message continue the Session?',
      '',
      ...choices.map((choice, index) =>
        index === this.selectedIndex
          ? chalk.hex(colors.accent)(`${GLYPH.focus} ${choice.label}`)
          : `  ${choice.label}`,
      ),
    ];
    return renderPanelFrame(
      {
        title: 'Queue paused',
        meta: `${this.options.pendingCount} pending`,
        body,
        footer: keyHints(KEY_HINT.select, KEY_HINT.confirm, 'Esc keep draft'),
      },
      width,
      undefined,
      'warning',
    );
  }

  invalidate(): void {}

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.options.onDecision('cancel');
  }
}
