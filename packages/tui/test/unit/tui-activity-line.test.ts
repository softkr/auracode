import { stripAnsi, visibleWidth } from '../../src/tui/rendering/text.js';
import { Chalk } from 'chalk';
import { describe, expect, it, vi } from 'vitest';
import {
  TuiActivityLine,
  type TuiActivityLineState,
} from '../../src/tui/shell/activity-line.js';
import { tuiColors } from '../../src/tui/theme/runtime.js';
import { formatTuiShortcut } from '../../src/tui/shell/shortcut-labels.js';
import { createDefaultTuiKeybindingRegistry } from '../../src/tui/shell/keybindings.js';

function render(state: TuiActivityLineState, width = 80): string {
  const component = new TuiActivityLine(state, {
    animate: false,
    now: () => 10_000,
  });
  return component.render(width).join('\n');
}

describe('TuiActivityLine', () => {
  it('renders a sanitized model retry counter as transient activity', () => {
    expect(
      render({
        phase: 'retrying',
        runId: 'turn-1',
        message: 'Retrying model request · 2/5',
      }),
    ).toContain('Retrying model request · 2/5');
  });

  it('mentions a loading session, and moves the light, only once it takes a second', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(10_000);
      const line = new TuiActivityLine({ phase: 'loading', loadingTarget: 'session' });
      vi.setSystemTime(10_999);
      expect(line.render(80)).toEqual([]);
      expect(line.lightElapsedMs()).toBeUndefined();
      vi.setSystemTime(11_000);
      expect(line.render(80).join('')).toContain('Loading session');
      expect(line.lightElapsedMs()).toBe(1_000);
      line.setState({ phase: 'loading', runId: 'turn-1' });
      expect(line.render(80).join('')).toContain('Thinking');
      line.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stays out of the message stream while idle', () => {
    expect(render({ phase: 'idle' })).toBe('');
  });

  it.each([
    [{ phase: 'loading', runId: 'turn-1', startedAtMs: 8_000 }, 'Thinking'],
    [{ phase: 'loading', loadingTarget: 'session', startedAtMs: 8_000 }, 'Loading session'],
    [{ phase: 'running', runId: 'turn-1', startedAtMs: 8_000 }, 'Running'],
    [{ phase: 'reconnecting', runId: 'turn-1', startedAtMs: 8_000 }, 'Reconnecting'],
    [{ phase: 'compacting', runId: 'turn-1', startedAtMs: 8_000 }, 'Compacting context'],
    [{ phase: 'stopping', runId: 'turn-1', startedAtMs: 8_000 }, 'Stopping response'],
  ] satisfies Array<[TuiActivityLineState, string]>)(
    '%s renders one aggregate label',
    (state, label) => {
      const output = render(state);

      expect(output).toContain(label);
      expect(output).toContain('2s');
      expect(output).not.toMatch(/Esc|waiting|Read ·|src\//u);
    },
  );

  it.each([
    [60_000, '1min0s'],
    [3_599_999, '59min59s'],
    [3_600_000, '1h0min0s'],
    [7_731_000, '2h8min51s'],
    [7_770_000, '2h9min30s'],
  ])('renders %s ms using compact hours, minutes, and seconds', (elapsedMs, expected) => {
    const state: TuiActivityLineState = {
      phase: 'loading',
      runId: 'turn-1',
      startedAtMs: 10_000 - elapsedMs,
      controls: ['guide', 'details', 'interrupt'],
    };
    expect(render(state, 120)).toContain(`Thinking  ${expected}`);
    for (const width of [16, 24, 40, 80]) {
      expect(visibleWidth(render(state, width))).toBeLessThanOrEqual(width);
    }
  });

  it('makes a stopping response read as a danger state instead of running', () => {
    const chalk = new Chalk({ level: 3 });
    const paint = (phase: 'stopping' | 'running') =>
      new TuiActivityLine({ phase, runId: 'turn-1' }, { animate: false, now: () => 0, chalk })
        .render(80)
        .join('');

    expect(paint('stopping')).toBe(chalk.hex(tuiColors.error)('Stopping response'));
    expect(paint('running')).toBe(chalk.hex(tuiColors.warning)('Running'));
  });

  it('renders a bounded Runtime error without an elapsed timer', () => {
    const component = new TuiActivityLine(
      { phase: 'error', message: 'authentication expired\u001B[31m' },
      { animate: true, now: () => 10_000 },
    );

    const rendered = stripAnsi(component.render(80).join('\n'));
    expect(rendered).toContain('Error  authentication expired');
    expect(rendered).not.toContain('10s');
    component.dispose();
  });

  it('suppresses the visible row for a settled failure already shown in the transcript', () => {
    // The generic "Runtime error" label would only repeat the transcript error. The machine
    // readback keeps the failure on the shell state (agentErrorSettled), independent of this row.
    expect(render({ phase: 'error', errorSettled: true })).toBe('');
    expect(render({ phase: 'error', errorSettled: true, runId: 'turn_boom' })).toBe('');
  });

  it('still renders an error row when the failure carries its own message', () => {
    const rendered = stripAnsi(
      render({ phase: 'error', errorSettled: true, message: 'boom' }),
    );
    expect(rendered).toContain('Error  boom');
  });

  it.each([80, 40, 28])(
    'fits the label and elapsed time at %s columns',
    (width) => {
      const output = render({ phase: 'running', runId: 'turn-1', startedAtMs: 8_000 }, width);

      expect(stripAnsi(output)).toMatch(/^Running {2}2s/u);
      expect(visibleWidth(output)).toBeLessThanOrEqual(width);
    },
  );

  it('offers the run controls next to the run they act on', () => {
    const output = render({
      phase: 'running',
      runId: 'turn-1',
      startedAtMs: 8_000,
      controls: ['guide', 'interrupt'],
    });

    expect(output).toContain('Running  2s');
    expect(output).toContain(`${formatTuiShortcut('enter')} steer`);
    expect(output).toContain('Esc stop');
  });

  it('renders controls from the active host keybinding registry', () => {
    const keybindings = createDefaultTuiKeybindingRegistry().withOverrides({
      'run.submit-guidance': 'ctrl+y',
    });
    const component = new TuiActivityLine(
      {
        phase: 'running',
        runId: 'turn-1',
        controls: ['guide'],
      },
      { animate: false, keybindings },
    );

    expect(component.render(80).join('\n')).toContain('Ctrl+Y steer');
  });

  it('shows one-decimal provider output throughput while a run is active', () => {
    const output = render({
      phase: 'running',
      runId: 'turn-1',
      startedAtMs: 8_000,
      outputTokensPerSecond: 63,
    });

    expect(output).toContain('   63 tok/s');
  });

  it.each([undefined, 0, Number.NaN, Number.POSITIVE_INFINITY])(
    'hides unavailable output throughput (%s)',
    (outputTokensPerSecond) => {
      const output = render({
        phase: 'running',
        runId: 'turn-1',
        outputTokensPerSecond,
      });

      expect(output).not.toContain('tok/s');
    },
  );

  it('drops steer before interrupt when the line runs out of room', () => {
    const state: TuiActivityLineState = {
      phase: 'running',
      runId: 'turn-1',
      startedAtMs: 8_000,
      controls: ['guide', 'interrupt'],
    };
    const full = visibleWidth(render(state, 200));

    const withoutGuide = render(state, full - 1);
    expect(withoutGuide).not.toContain('steer');
    expect(withoutGuide).toContain('Esc stop');
    expect(visibleWidth(withoutGuide)).toBeLessThanOrEqual(full - 1);

    const bare = render(state, 20);
    expect(bare).toContain('Running');
    expect(bare).not.toContain('stop');
    expect(visibleWidth(bare)).toBeLessThanOrEqual(20);
  });

  it('reveals elapsed time after the initial 0s flash window', () => {
    let now = 1_000;
    const component = new TuiActivityLine(
      { phase: 'loading', runId: 'turn-1' },
      { animate: false, now: () => now },
    );

    now = 2_499;
    expect(component.render(80).join('\n')).toContain('Thinking');
    expect(component.render(80).join('\n')).not.toContain('0s');
    now = 2_500;
    expect(component.render(80).join('\n')).toContain('Thinking  1s');
  });

  it('keeps one turn clock across loading, running, reconnecting, and stopping', () => {
    let now = 1_000;
    const component = new TuiActivityLine(
      { phase: 'loading', runId: 'turn-1' },
      { animate: false, now: () => now },
    );

    now = 4_000;
    component.setState({ phase: 'running', runId: 'turn-1' });
    now = 7_000;
    component.setState({ phase: 'reconnecting', runId: 'turn-1' });
    now = 9_000;
    component.setState({ phase: 'stopping', runId: 'turn-1' });

    expect(component.render(80).join('\n')).toContain('8s');
  });

  it('preserves the turn clock while an interaction panel temporarily owns the status', () => {
    let now = 1_000;
    const component = new TuiActivityLine(
      { phase: 'running', runId: 'turn-1' },
      { animate: false, now: () => now },
    );

    now = 5_000;
    component.setState({ phase: 'idle', runId: 'turn-1' });
    expect(component.render(80)).toEqual([]);
    now = 9_000;
    component.setState({ phase: 'running', runId: 'turn-1' });

    expect(component.render(80).join('\n')).toContain('8s');
  });

  it('replaces only the Running label with a supplied label', () => {
    const output = render({
      phase: 'running',
      runId: 'turn-1',
      startedAtMs: 8_000,
      label: 'Consulting advisor · gpt-x',
    });

    expect(output).toContain('Consulting advisor · gpt-x  2s');
    expect(output).not.toContain('Running');
    expect(
      render({ phase: 'compacting', runId: 'turn-1', startedAtMs: 8_000, label: 'Other' }),
    ).toContain('Compacting context');
  });

  it('reveals a note after the elapsed time once the clock reaches its threshold', () => {
    let now = 1_000;
    const component = new TuiActivityLine(
      {
        phase: 'running',
        runId: 'turn-1',
        startedAtMs: 1_000,
        note: { text: 'max 5min', afterMs: 35_000 },
      },
      { animate: false, now: () => now },
    );

    now = 35_999;
    expect(component.render(80).join('\n')).toContain('Running  34s');
    expect(component.render(80).join('\n')).not.toContain('max 5min');
    now = 36_000;
    expect(component.render(80).join('\n')).toContain('Running  35s   max 5min');
  });

  it('drops run controls before a revealed note on a narrow line', () => {
    const state: TuiActivityLineState = {
      phase: 'running',
      runId: 'turn-1',
      startedAtMs: 8_000,
      note: { text: 'max 5min', afterMs: 1_000 },
      controls: ['guide', 'interrupt'],
    };
    const width = visibleWidth(render(state, 200)) - 1;

    const output = render(state, width);
    expect(output).toContain('Running  2s   max 5min');
    expect(output).not.toContain('steer');
    expect(visibleWidth(output)).toBeLessThanOrEqual(width);
  });

  it.each([1, 2, 3] as const)(
    'keeps every run phase still at color level %s while only the clock advances',
    (level) => {
      let now = 10_000;
      const chalk = new Chalk({ level });
      for (const phase of ['loading', 'running', 'retrying', 'compacting', 'stopping'] as const) {
        const component = new TuiActivityLine(
          { phase, runId: 'turn-1', startedAtMs: 8_000 },
          { animate: false, now: () => now, chalk },
        );
        now = 10_000;
        const first = component.render(80);
        now = 10_900;
        expect(component.render(80)).toEqual(first);
        expect(first.join('')).not.toMatch(/\u001B\[48;|[\u2800-\u28FF]/u);
      }
    },
  );

  it('redraws at most four times a second, and once a second with motion off', () => {
    vi.useFakeTimers();
    try {
      for (const [motion, frames] of [
        [true, 12],
        [false, 3],
      ] as const) {
        const requestRender = vi.fn();
        const component = new TuiActivityLine(
          { phase: 'running', runId: 'turn-1' },
          { requestRender, motion },
        );
        vi.advanceTimersByTime(3_000);
        expect(requestRender).toHaveBeenCalledTimes(frames);
        component.dispose();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves the light only while a run is live and motion is on', () => {
    let now = 1_000;
    const options = { now: () => now };
    const moving = new TuiActivityLine({ phase: 'idle' }, options);
    const still = new TuiActivityLine(
      { phase: 'running', runId: 'turn-1' },
      { ...options, motion: false },
    );
    expect(moving.lightElapsedMs()).toBeUndefined();
    moving.setState({ phase: 'loading', runId: 'turn-1' });
    now = 3_000;
    moving.setState({ phase: 'running', runId: 'turn-1' });
    expect(moving.lightElapsedMs()).toBe(2_000);
    expect(still.lightElapsedMs()).toBeUndefined();
    moving.setState({ phase: 'idle' });
    expect(moving.lightElapsedMs()).toBeUndefined();
    moving.dispose();
    still.dispose();
  });

  it('releases the animation timer when idle', () => {
    vi.useFakeTimers();
    try {
      const requestRender = vi.fn();
      const component = new TuiActivityLine(
        { phase: 'running', runId: 'turn-1' },
        { requestRender },
      );

      vi.advanceTimersByTime(750);
      expect(requestRender).toHaveBeenCalledTimes(3);
      component.setState({ phase: 'idle' });
      vi.advanceTimersByTime(750);
      expect(requestRender).toHaveBeenCalledTimes(3);
      component.dispose();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
