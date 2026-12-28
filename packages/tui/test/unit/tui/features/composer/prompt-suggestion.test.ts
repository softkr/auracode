import { describe, expect, it } from 'vitest';

import { TuiPromptSuggestionStore } from '../../../../../src/tui/features/composer/prompt-suggestion.js';
import type { TuiRuntimeEvent } from '../../../../../src/types/runtime-events.js';

const generated = (turnId: string, suggestion = 'Run the tests'): TuiRuntimeEvent => ({
  type: 'turn.prompt_suggestion.generated',
  timestampMs: 1,
  source: 'runtime',
  sessionId: 'session-1',
  turnId,
  suggestion,
  promptVersion: 'task-next-action-v2',
  elapsedMs: 420,
});

const started = (turnId: string, sessionId = 'session-1'): TuiRuntimeEvent => ({
  type: 'session.start',
  timestampMs: 1,
  source: 'runtime',
  sessionId,
  turnId,
  queueItemIds: [],
});

describe('TuiPromptSuggestionStore', () => {
  it('offers a generated suggestion only in the Session that produced it', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe(started('turn-1'));

    expect(store.observe(generated('turn-1'))).toBe(true);

    expect(store.candidate('session-1')?.text).toBe('Run the tests');
    expect(store.candidate('session-2')).toBeUndefined();
    expect(store.candidate(undefined)).toBeUndefined();
  });

  it('retires the suggestion when a newer Turn starts and refuses its late result', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe(started('turn-1'));
    store.observe(generated('turn-1'));

    expect(store.observe(started('turn-2'))).toBe(true);
    expect(store.candidate('session-1')).toBeUndefined();
    expect(store.observe(generated('turn-1'))).toBe(false);
    expect(store.candidate('session-1')).toBeUndefined();
  });

  it('keeps each Session’s suggestion independent of the others', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe(generated('turn-1'));
    store.observe({ ...generated('turn-7', 'Open the PR'), sessionId: 'session-2' });

    expect(store.observe(started('turn-9', 'session-3'))).toBe(false);
    expect(store.candidate('session-1')?.text).toBe('Run the tests');
    expect(store.candidate('session-2')?.text).toBe('Open the PR');
  });

  it('stores terminal-safe text', () => {
    const store = new TuiPromptSuggestionStore();

    store.observe(generated('turn-1', '  Run the \u001b[31mtests\u001b[0m\u0007  '));

    expect(store.candidate('session-1')?.text).toBe('Run the tests');
  });

  it('retires the suggestion when the conversation is rewound', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe(generated('turn-1'));

    store.observe({
      type: 'message.rewind',
      timestampMs: 1,
      source: 'runtime',
      sessionId: 'session-1',
    });

    expect(store.candidate('session-1')).toBeUndefined();
  });

  it('refuses a late result for the rewound Turn until a newer Turn starts', () => {
    const store = new TuiPromptSuggestionStore();
    const rewind: TuiRuntimeEvent = {
      type: 'message.rewind',
      timestampMs: 1,
      source: 'runtime',
      sessionId: 'session-1',
    };
    store.observe(started('turn-1'));
    // Rewind lands while the suggestion for turn-1 is still generating.
    store.observe(rewind);

    expect(store.observe(generated('turn-1'))).toBe(false);
    expect(store.candidate('session-1')).toBeUndefined();

    store.observe(started('turn-2'));
    expect(store.observe(generated('turn-2', 'Commit the fix'))).toBe(true);
    expect(store.candidate('session-1')?.text).toBe('Commit the fix');
  });

  it('refuses a late result after a rewind even when the Turn start was never observed', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe({
      type: 'message.rewind',
      timestampMs: 1,
      source: 'runtime',
      sessionId: 'session-1',
    });

    expect(store.observe(generated('turn-1'))).toBe(false);
    expect(store.candidate('session-1')).toBeUndefined();
  });

  it('retires a suggestion on any send of its Session', () => {
    const store = new TuiPromptSuggestionStore();
    store.observe(generated('turn-1'));

    store.submitted('session-2');
    expect(store.candidate('session-1')?.text).toBe('Run the tests');
    store.submitted('session-1');
    expect(store.candidate('session-1')).toBeUndefined();
  });
});
