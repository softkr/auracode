import { describe, expect, it, vi } from 'vitest';

import { TuiRunCoordinator } from '../../src/application/run-coordinator.js';
import type { TuiMessage } from '../../src/runtime/stream-events.js';

describe('TuiRunCoordinator response usage', () => {
  it('counts each response once, accepts corrections, and preserves buckets absent from later responses', async () => {
    const first: TuiMessage = { id: 'response-1', turnId: 'turn-1', role: 'assistant', content: 'work', usage: { inputTokens: 10, outputTokens: 2, cacheReadTokens: 50 } };
    const messages: TuiMessage[] = [
      first,
      first,
      { ...first, usage: { inputTokens: 6, outputTokens: undefined } },
      { ...first, id: 'response-2', usage: { outputTokens: 3 } },
      { ...first, id: 'other-turn', turnId: 'other', usage: { inputTokens: 100 } },
      { ...first, id: 'compaction', kind: 'compaction', usage: undefined },
    ];
    const runtime = {
      sendMessage: vi.fn(async function* () {
        for (const message of messages) yield { type: 'message' as const, message };
        yield { type: 'session-status' as const, status: 'finished' as const };
      }),
      abortSession: vi.fn(async () => true),
      steer: vi.fn(async () => ({ queueItemId: 'unused' })),
    };
    const result = await new TuiRunCoordinator(runtime).execute({
      turnId: 'turn-1', session: Promise.resolve({ sessionId: 'session-1' }),
      content: 'Fix it', workspace: '/tmp/workspace', version: 'test',
    });

    expect(result.outcome.usage).toEqual({ inputTokens: 6, outputTokens: 5, cacheReadTokens: 50 });
    expect(result.outcome.usageResponses).toHaveLength(2);
    expect(result.outcome.usageResponses?.map((response) => response.messageId)).toEqual(['response-1', 'response-2']);
  });

  const codex = { providerId: 'custom_provider:openai-codex', modelId: 'gpt-test' };
  it.each([
    ['one model under its stored and its short name', 'openai-codex/gpt-test', [codex], false],
    ['the same when the catalog cannot be read', 'openai-codex/gpt-test', [], false],
    ['another model', 'openai-codex/gpt-other', [codex], true],
    [
      'another route to a model of that name',
      'openai-codex/gpt-test',
      [codex, { ...codex, providerId: 'openai-codex' }],
      true,
    ],
  ])('reports a replaced model only when it differs: %s', async (_name, served, models, replaced) => {
    const runtime = {
      sendMessage: vi.fn(async function* () {
        yield { type: 'session-status' as const, status: 'finished' as const };
      }),
      abortSession: vi.fn(async () => true),
      steer: vi.fn(async () => ({ queueItemId: 'unused' })),
      getSessionUsage: vi.fn(async () => ({ rows: [{ turnId: 'turn-1', model: served }] })),
      listModels: vi.fn(async () => models),
    };
    const { outcome } = await new TuiRunCoordinator(runtime as never).execute({
      turnId: 'turn-1',
      session: Promise.resolve({ sessionId: 'session-1', model: codex }),
      content: 'Fix it',
      workspace: '/tmp/workspace',
      version: 'test',
    });

    expect(outcome.modelReplacement !== undefined).toBe(replaced);
  });
});
