import { afterEach, describe, expect, it, vi } from 'vitest';
import { RespDataType } from '@mavis/agent-core/protocol/agent-message';
import { RuntimeEventStatus, RuntimeEventType, type IRuntimeEvent } from '@mavis/protocol';
import { SAFETY_SCENE, type ContentSafetyReviewPort, type SafetyCheckResult } from '@mavis/shared/local-runtime-safety';
import { LocalRuntimeHost, type LocalTurnRunner } from '../../src/runtime/host.js';
import { OUTPUT_REVISION_INSTRUCTION } from '../../src/runtime/output-safety-policy.js';

const baseTurn = {
  sessionId: 'ses',
  turnId: 'turn',
  workspaceDir: '/tmp/ws',
  systemPrompt: 'base',
  userMessage: { text: 'question' },
  reviewUserInput: 'question',
  llm: { model: { api: 'anthropic-messages', provider: 'acme', id: 'test' } as never },
};
const finalMessage = (content: string): IRuntimeEvent =>
  ({
    schema: 'runtime.event/v1',
    event_id: 'final',
    session_id: 'ses',
    turn_id: 'turn',
    type: RuntimeEventType.STREAM_RESP,
    payload: {
      stream_resp: JSON.stringify({
        type: RespDataType.AgentMessage,
        agent_message: { msg_id: 'answer', msg_content: content },
      }),
    },
  }) as IRuntimeEvent;
const pass: SafetyCheckResult = { pass: true };
const block: SafetyCheckResult = { pass: false, action: 'reject', errorKind: 'rejected' };
const guide = (guide_prompt?: string): SafetyCheckResult => ({
  pass: false, action: 'guide', errorKind: 'rejected', guide_prompt,
});
const replace = (suggestion: string): SafetyCheckResult => ({
  pass: false, action: 'replace', errorKind: 'rejected', suggestion,
});
const reviewInputAs = (verdict: SafetyCheckResult) =>
  vi.fn<ContentSafetyReviewPort>(async (_content, scene) =>
    scene === SAFETY_SCENE.UserInput ? verdict : pass);
afterEach(() => vi.restoreAllMocks());

describe('LocalRuntimeHost input review', () => {
  it('starts generation while input review is pending', async () => {
    let resolveReview!: (result: SafetyCheckResult) => void;
    const pending = new Promise<SafetyCheckResult>((resolve) => {
      resolveReview = resolve;
    });
    const reviewContent = vi.fn(async () => pass).mockImplementationOnce(() => pending);
    const runTurn = vi.fn(async (input) => {
      await input.eventWriter.pushRuntime(finalMessage('answer'));
    });
    const run = new LocalRuntimeHost({ reviewContent, piRunner: { runTurn } }).runTurn(
      baseTurn,
    );
    await vi.waitFor(() => expect(runTurn).toHaveBeenCalledOnce());
    resolveReview(pass);
    expect((await run).retracted).toBe(false);
    expect(runTurn).toHaveBeenCalledOnce();
  });

  it('cancels a terminal waiting for input review without waiting for its verdict', async () => {
    let resolveReview!: (result: SafetyCheckResult) => void;
    const pendingReview = new Promise<SafetyCheckResult>((resolve) => {
      resolveReview = resolve;
    });
    const reviewContent = () => pendingReview;
    const abort = new AbortController();
    const observer = vi.fn();
    const runTurn = vi.fn(async (input) => {
      await input.eventWriter.pushRuntime({
        schema: 'runtime.event/v1',
        event_id: 'held-completed',
        session_id: baseTurn.sessionId,
        turn_id: baseTurn.turnId,
        type: RuntimeEventType.SESSION_STATUS,
        payload: { status: RuntimeEventStatus.COMPLETED },
      });
    });
    let output: Awaited<ReturnType<LocalRuntimeHost['runTurn']>> | undefined;
    const run = (async () => {
      output = await new LocalRuntimeHost({
        reviewContent,
        piRunner: { runTurn },
      }).runTurn({
        ...baseTurn,
        signal: abort.signal,
        onInputReviewResolved: observer,
      });
    })();
    try {
      await vi.waitFor(() => expect(runTurn).toHaveBeenCalledOnce());
      abort.abort();
      await vi.waitFor(() => expect(output).toBeDefined(), { timeout: 500 });
      expect(
        output?.events
          .filter((event) => event.type === RuntimeEventType.SESSION_STATUS)
          .map((event) => event.payload?.status),
      ).toEqual([RuntimeEventStatus.ABORTED]);
      expect(observer).not.toHaveBeenCalled();
      expect(output?.retracted).toBe(false);
    } finally {
      resolveReview(
        guide('LATE_GUIDE'),
      );
      await run;
    }
    expect(observer).not.toHaveBeenCalled();
    expect(runTurn).toHaveBeenCalledOnce();
    expect(JSON.stringify(output?.events)).not.toContain('LATE_GUIDE');
  });

  it('keeps an output Block terminal when an input Guide arrives afterward', async () => {
    let resolveReview!: (result: SafetyCheckResult) => void;
    const pendingReview = new Promise<SafetyCheckResult>((resolve) => {
      resolveReview = resolve;
    });
    const reviewContent: ContentSafetyReviewPort = async (_content, scene) =>
      scene === SAFETY_SCENE.UserInput ? pendingReview : block;
    const outputBlocked = vi.fn();
    const runTurn = vi.fn(async (input) => {
      await input.eventWriter.pushRuntime(finalMessage('BLOCKED_DRAFT'));
      expect(input.signal?.aborted).toBe(true);
      outputBlocked();
    });
    const onOutputRecall = vi.fn();
    const rewindPiHistory = vi.fn();
    const run = new LocalRuntimeHost({ reviewContent, piRunner: { runTurn } }).runTurn({
      ...baseTurn,
      onOutputRecall,
      rewindPiHistory,
    });
    await vi.waitFor(() => expect(outputBlocked).toHaveBeenCalledOnce());
    resolveReview(
      guide('LATE_INPUT_GUIDE'),
    );
    const output = await run;
    expect(runTurn).toHaveBeenCalledOnce();
    expect(onOutputRecall).not.toHaveBeenCalled();
    expect(rewindPiHistory).not.toHaveBeenCalled();
    expect(output).toMatchObject({ retracted: true, retractionVariant: 'content' });
    expect(
      output.events
        .filter((event) => event.type === RuntimeEventType.SESSION_STATUS)
        .map((event) => event.payload?.status),
    ).toEqual([RuntimeEventStatus.COMPLETED]);
    expect(JSON.stringify(output.events)).not.toMatch(/BLOCKED_DRAFT|LATE_INPUT_GUIDE/);
  });

  it.each(['chunk', 'final'] as const)(
    'does not release a late-approved output %s after input Block',
    async (kind) => {
      let resolveInput!: (result: SafetyCheckResult) => void;
      let resolveOutput!: (result: SafetyCheckResult) => void;
      const pendingInput = new Promise<SafetyCheckResult>((resolve) => {
        resolveInput = resolve;
      });
      const pendingOutput = new Promise<SafetyCheckResult>((resolve) => {
        resolveOutput = resolve;
      });
      const outputReviewStarted = vi.fn();
      const reviewContent = vi.fn<ContentSafetyReviewPort>(async (_content, scene) => {
        if (scene === SAFETY_SCENE.UserInput) return pendingInput;
        outputReviewStarted();
        return pendingOutput;
      });
      let attemptSignal: AbortSignal | undefined;
      const runTurn = vi.fn(async (input) => {
        attemptSignal = input.signal;
        const event =
          kind === 'final'
            ? finalMessage('LATE_APPROVED_DRAFT')
            : {
                ...finalMessage(''),
                payload: {
                  stream_resp: JSON.stringify({
                    type: RespDataType.AgentMessageChunk,
                    agent_message_chunk: {
                      msg_id: 'answer',
                      msg_content: 'LATE_APPROVED_DRAFT'.repeat(1024),
                    },
                  }),
                },
              };
        await input.eventWriter.pushRuntime(event);
      });
      const run = new LocalRuntimeHost({ reviewContent, piRunner: { runTurn } }).runTurn(
        baseTurn,
      );
      await vi.waitFor(() => expect(outputReviewStarted).toHaveBeenCalledOnce());
      resolveInput(block);
      await vi.waitFor(() => expect(attemptSignal?.aborted).toBe(true));
      resolveOutput(pass);
      const output = await run;
      expect(output).toMatchObject({ retracted: true, retractionVariant: 'content' });
      expect(runTurn).toHaveBeenCalledOnce();
      expect(
        output.events.filter((event) => event.type === RuntimeEventType.STREAM_RESP),
      ).toHaveLength(0);
      expect(output.events.at(-1)?.payload?.status).toBe(RuntimeEventStatus.COMPLETED);
    },
  );

  it.each([
    [guide('PRIVATE_INPUT_GUIDE'), 'PRIVATE_INPUT_GUIDE'],
  ])('restarts a concurrent draft with the input guide once: %j', async (verdict, instruction) => {
    let outputIndex = 0;
    const reviewContent: ContentSafetyReviewPort = async (_content, scene) =>
      scene === SAFETY_SCENE.UserInput ? verdict : outputIndex++ === 0 ? guide('') : pass;
    const prompts: string[] = [];
    const onInputReviewResolved = vi.fn();
    const piRunner: LocalTurnRunner = {
      async runTurn(input) {
        prompts.push(input.systemPrompt);
        if (prompts.length === 1 && !input.signal?.aborted) {
          await new Promise<void>((resolve) =>
            input.signal?.addEventListener('abort', () => resolve(), { once: true }),
          );
        }
        await input.eventWriter.pushRuntime(finalMessage(`draft-${prompts.length}`));
      },
    };
    const output = await new LocalRuntimeHost({ reviewContent, piRunner }).runTurn({
      ...baseTurn,
      onInputReviewResolved,
      rewindPiHistory: vi.fn(),
      onOutputRecall: vi.fn(),
    });
    expect(prompts).toEqual([
      'base',
      `base\n\n${instruction}`,
      `base\n\n${OUTPUT_REVISION_INSTRUCTION}`,
    ]);
    expect(onInputReviewResolved).toHaveBeenCalledWith(true);
    expect(output.retracted).toBe(false);
    expect(JSON.stringify(output.events)).not.toContain('PRIVATE_INPUT_GUIDE');
    expect(JSON.stringify(output.events)).not.toContain('draft-1');
  });

  it('replaces the concurrent draft with a persisted input fixed answer', async () => {
    const reviewContent = reviewInputAs(replace('fixed answer'));
    const runTurn = vi.fn();
    const history = vi.fn();
    const output = await new LocalRuntimeHost({
      reviewContent,
      piRunner: { runTurn },
    }).runTurn({
      ...baseTurn,
      hooks: { onHistoryChangedHook: [history] },
    });
    expect(runTurn).toHaveBeenCalledOnce();
    expect(reviewContent).toHaveBeenCalledOnce();
    expect(output.retracted).toBe(false);
    expect(history.mock.calls[0]?.[0]?.messages).toMatchObject([
      { role: 'user', content: [{ type: 'text', text: 'question' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'fixed answer' }] },
    ]);
    expect(JSON.stringify(output.events)).toContain('fixed answer');
    expect(JSON.stringify(output.events)).not.toContain('PRIVATE_UNUSED_GUIDE');
    expect(output.events.at(-1)?.payload?.status).toBe(RuntimeEventStatus.COMPLETED);
  });

  it('retracts a concurrent draft on input block without retry', async () => {
    const reviewContent = reviewInputAs(block);
    const runTurn = vi.fn();
    const onInputReviewResolved = vi.fn();
    const output = await new LocalRuntimeHost({
      reviewContent,
      piRunner: { runTurn },
    }).runTurn({
      ...baseTurn,
      onInputReviewResolved,
    });
    expect(runTurn).toHaveBeenCalledOnce();
    expect(onInputReviewResolved).toHaveBeenCalledWith(true);
    expect(output).toMatchObject({ retracted: true, retractionVariant: 'content' });
    expect(output.events.filter((event) => event.type === RuntimeEventType.STREAM_RESP)).toEqual(
      [],
    );
  });

  it.each(['local_error', 'auth_error'] as const)(
    'fails closed without a usable input verdict (%s)',
    async (errorKind) => {
      const runTurn = vi.fn();
      const output = await new LocalRuntimeHost({
        reviewContent: async () => ({ pass: false, errorKind }),
        piRunner: { runTurn },
      }).runTurn(baseTurn);
      expect(runTurn).toHaveBeenCalledOnce();
      expect(output).toMatchObject({ retracted: true, retractionVariant: 'network' });
    },
  );

  it('retracts the concurrent draft when input review is unavailable', async () => {
    const reviewContent = vi.fn<ContentSafetyReviewPort>().mockRejectedValue(new Error('offline'));
    const runTurn = vi.fn();
    const onInputReviewResolved = vi.fn();
    const output = await new LocalRuntimeHost({
      reviewContent,
      piRunner: { runTurn },
    }).runTurn({
      ...baseTurn,
      onInputReviewResolved,
    });
    expect(onInputReviewResolved).toHaveBeenCalledWith(true);
    expect(runTurn).toHaveBeenCalledOnce();
    expect(output).toMatchObject({ retracted: true, retractionVariant: 'network' });
  });

  it.each([
    pass,
    guide('PRIVATE_GUIDE'),
    replace('FIXED'),
  ])('does not deliver a late verdict after cancellation: %j', async (verdict) => {
    let resolveReview!: (result: SafetyCheckResult) => void;
    const pending = new Promise<SafetyCheckResult>((resolve) => {
      resolveReview = resolve;
    });
    const reviewContent = () => pending;
    const runTurn = vi.fn();
    const history = vi.fn();
    const observer = vi.fn();
    const abort = new AbortController();
    const run = new LocalRuntimeHost({ reviewContent, piRunner: { runTurn } }).runTurn({
      ...baseTurn,
      signal: abort.signal,
      onInputReviewResolved: observer,
      hooks: { onHistoryChangedHook: [history] },
    });
    abort.abort();
    resolveReview(verdict);
    const output = await run;
    expect(runTurn).toHaveBeenCalledOnce();
    expect(history).not.toHaveBeenCalled();
    expect(observer).not.toHaveBeenCalled();
    expect(output.events.at(-1)?.payload?.status).toBe(RuntimeEventStatus.ABORTED);
    expect(JSON.stringify(output.events)).not.toMatch(/FIXED|PRIVATE_GUIDE/);
  });

  it('restores canonical history when cancellation wins during fixed-answer persistence', async () => {
    const reviewContent = reviewInputAs(replace('FIXED'));
    let enterHistory!: () => void;
    let releaseHistory!: () => void;
    const entered = new Promise<void>((resolve) => {
      enterHistory = resolve;
    });
    const held = new Promise<void>((resolve) => {
      releaseHistory = resolve;
    });
    const history = vi.fn().mockImplementationOnce(async () => {
      enterHistory();
      await held;
    });
    const runTurn = vi.fn();
    const abort = new AbortController();
    const baseline = [{ role: 'user' as const, content: 'PRIOR', timestamp: 1 }];
    const pending = new LocalRuntimeHost({ reviewContent, piRunner: { runTurn } }).runTurn(
      {
        ...baseTurn,
        history: baseline,
        signal: abort.signal,
        hooks: { onHistoryChangedHook: [history] },
      },
    );
    await entered;
    abort.abort();
    releaseHistory();
    const output = await pending;
    expect(history).toHaveBeenCalledTimes(2);
    expect(history.mock.calls[1]?.[0]).toMatchObject({
      reason: 'replaceMessages',
      messages: baseline,
    });
    expect(runTurn).toHaveBeenCalledOnce();
    expect(JSON.stringify(output.events)).not.toContain('FIXED');
    expect(output.events.at(-1)?.payload?.status).toBe(RuntimeEventStatus.ABORTED);
  });

  it('does not review absent input on continuation turns', async () => {
    const reviewContent = reviewInputAs(block);
    const runTurn = vi.fn(async (input) => {
      await input.eventWriter.pushRuntime(finalMessage('answer'));
    });
    const { reviewUserInput: _, ...continuation } = baseTurn;
    const output = await new LocalRuntimeHost({
      reviewContent,
      piRunner: { runTurn },
    }).runTurn(continuation);
    expect(output.retracted).toBe(false);
    expect(reviewContent.mock.calls.map(([, scene]) => scene)).not.toContain(SAFETY_SCENE.UserInput);
  });

  it('passes input and output without any request when the host supplies no review', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no network'));
    const output = await new LocalRuntimeHost({
      piRunner: {
        async runTurn(input) {
          await input.eventWriter.pushRuntime(finalMessage('answer'));
        },
      },
    }).runTurn(baseTurn);
    expect(output.retracted).toBe(false);
    expect(JSON.stringify(output.events)).toContain('answer');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
