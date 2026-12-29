/**
 * LocalOutputSafetyEventWriter × SafetyCheckV2 guide review path.
 *
 * Coverage:
 * - Explicit V2 Review preserves a model-only guide and blocks the draft.
 * - A refusal without an explicit Review keeps the neutral regeneration path.
 * - Guidance may appear only at the system_prompt boundary, never in final AgentMessage or
 *   user-visible stream events (hard boundary).
 * - consumeGuidePrompt / resetGuideReview state machine.
 * - Metrics counting (`output_safety_check_total{decision=guide_review}`).
 */
import { describe, it, expect, vi } from 'vitest';

import { RespDataType } from '@mavis/agent-core/protocol/agent-message';
import { RuntimeEventType, type IRuntimeEvent } from '@mavis/protocol';

import { LocalOutputSafetyEventWriter } from '../../src/runtime/output-safety-writer.js';
import { noopMetricsClient } from '@mavis/shared/metrics-proxy';
import type { SafetyCheckResult } from '@mavis/shared/local-runtime-safety';
import { LocalRuntimeHost, type LocalTurnRunner } from '../../src/runtime/host.js';
import { OUTPUT_REVISION_INSTRUCTION } from '../../src/runtime/output-safety-policy.js';

function contentChunk(text: string, msgId = 'msg_1'): IRuntimeEvent {
  return {
    schema: 'runtime.event/v1',
    event_id: `evt_${Math.random().toString(36).slice(2)}`,
    session_id: 'ses_1',
    turn_id: 'turn_1',
    type: RuntimeEventType.STREAM_RESP,
    payload: {
      stream_resp: JSON.stringify({
        type: RespDataType.AgentMessageChunk,
        agent_message_chunk: { msg_id: msgId, msg_content: text },
      }),
    },
  } as IRuntimeEvent;
}

function finalMessageEvent(content: string, msgId = 'msg_1'): IRuntimeEvent {
  return {
    schema: 'runtime.event/v1',
    event_id: `evt_${Math.random().toString(36).slice(2)}`,
    session_id: 'ses_1',
    turn_id: 'turn_1',
    type: RuntimeEventType.STREAM_RESP,
    payload: {
      stream_resp: JSON.stringify({
        type: RespDataType.AgentMessage,
        agent_message: { msg_id: msgId, msg_content: content },
      }),
    },
  } as IRuntimeEvent;
}

interface CapturedSinkEvent {
  type: RuntimeEventType;
  text: string;
}

function makeSink(): {
  inner: {
    pushRuntime: (e: IRuntimeEvent) => Promise<void>;
    appendEvents: (e: IRuntimeEvent[]) => Promise<void>;
  };
  captured: CapturedSinkEvent[];
} {
  const captured: CapturedSinkEvent[] = [];
  const inner = {
    async pushRuntime(event: IRuntimeEvent): Promise<void> {
      const raw = event.payload?.stream_resp;
      if (typeof raw === 'string') {
        try {
          const parsed = JSON.parse(raw) as {
            type: number;
            agent_message?: { msg_content?: string };
          };
          if (parsed.type === RespDataType.AgentMessage && parsed.agent_message) {
            captured.push({ type: event.type, text: parsed.agent_message.msg_content ?? '' });
          }
        } catch {
          // ignore parse error
        }
      }
    },
    async appendEvents(events: IRuntimeEvent[]): Promise<void> {
      for (const e of events) await inner.pushRuntime(e);
    },
  };
  return { inner, captured };
}

const SENTINEL_GUIDE_PROMPT = 'V2-SECRET-GUIDE-PROMPT-DO-NOT-LEAK';

describe('LocalOutputSafetyEventWriter — V2 guide review', () => {
  it('explicit Review with guide_prompt blocks the draft and preserves the next attempt guide', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const sinkSpy = vi.spyOn(inner, 'pushRuntime');
    const onBlocked = vi.fn();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
      onBlocked,
    });
    await writer.pushRuntime(contentChunk('rejected draft'));
    await writer.pushRuntime(finalMessageEvent('rejected final'));
    expect(writer.blocked).toBe(true);
    expect(writer.guideReviewed).toBe(true);
    expect(onBlocked).toHaveBeenCalledOnce();
    expect(sinkSpy).not.toHaveBeenCalled();
    expect(checkText).toHaveBeenCalledOnce();
    expect(writer.consumeGuidePrompt()).toBe(SENTINEL_GUIDE_PROMPT);
  });

  it('reject without guide_prompt → 기존 block 경로로 처리', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        reason: 'rejected',
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('内容'));
    expect(writer.blocked).toBe(true);
    expect(writer.guideReviewed).toBe(false);
    expect(writer.consumeGuidePrompt()).toBeUndefined();
  });

  it('reject + 빈 문자열 guide_prompt → 누락으로 보고 block 경로로 처리(방어적)', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        reason: 'rejected',
        guide_prompt: '',
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('内容'));
    expect(writer.blocked).toBe(true);
    expect(writer.guideReviewed).toBe(false);
  });

  it('clean pass + guide_prompt 있음 → guide state를 건드리지 않음(guide_prompt는 reject일 때만 유효)', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: true,
        guide_prompt: SENTINEL_GUIDE_PROMPT,
      }),
    );
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('OK'));
    expect(writer.blocked).toBe(false);
    expect(writer.guideReviewed).toBe(false);
    expect(writer.consumeGuidePrompt()).toBeUndefined();
  });

  it('consumeGuidePrompt() 호출 후 상태를 비움(attempt 사이에 남지 않도록)', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        reason: 'rejected',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('问题内容'));
    expect(writer.guideReviewed).toBe(true);
    expect(writer.consumeGuidePrompt()).toBe(SENTINEL_GUIDE_PROMPT);
    expect(writer.consumeGuidePrompt()).toBeUndefined();
    expect(writer.guideReviewed).toBe(false);
  });

  it('resetGuideReview()가 상태를 비움(host가 attempt 경계마다 한 번 호출)', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        reason: 'rejected',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('问题内容'));
    expect(writer.guideReviewed).toBe(true);
    writer.resetGuideReview();
    expect(writer.guideReviewed).toBe(false);
    expect(writer.consumeGuidePrompt()).toBeUndefined();
  });

  it('CRITICAL: V2 guide_prompt 는 final AgentMessage / user-visible 스트림 이벤트에 절대 나타나지 않음', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        reason: 'rejected',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
        errorKind: 'rejected',
      }),
    );
    const { inner, captured } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
    });
    const sinkSpy = vi.spyOn(inner, 'pushRuntime');
    await writer.pushRuntime(contentChunk('问题内容1'));
    await writer.pushRuntime(finalMessageEvent('问题内容 final', 'msg_1'));
    expect(sinkSpy).not.toHaveBeenCalled();
    expect(captured).toEqual([]);
    // guide_prompt remains readable from internal writer state for the host to assemble systemPrompt.
    expect(writer.guideReviewed).toBe(true);
    expect(writer.consumeGuidePrompt()).toBe(SENTINEL_GUIDE_PROMPT);
  });

  it('metrics: guide review 결정은 decision=guide_review로 기록하고 output_safety_block_total에는 넣지 않음', async () => {
    const checkText = vi.fn(
      async (): Promise<SafetyCheckResult> => ({
        pass: false,
        action: 'guide',
        reason: 'rejected',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
        errorKind: 'rejected',
      }),
    );
    const { inner } = makeSink();
    const metrics = { ...noopMetricsClient };
    const counterSpy = vi.spyOn(metrics, 'counter');
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText,
      chunkThreshold: 0,
      metricsClient: metrics,
    });
    await writer.pushRuntime(contentChunk('问题内容'));
    // Find the guide_review decision.
    const guideReviewCalls = counterSpy.mock.calls.filter(
      (c) =>
        c[0] === 'output_safety_check_total' &&
        (c[2] as { decision?: string } | undefined)?.decision === 'guide_review',
    );
    expect(guideReviewCalls.length).toBeGreaterThan(0);
    // There must be no decision=block.
    const blockCalls = counterSpy.mock.calls.filter(
      (c) =>
        c[0] === 'output_safety_check_total' &&
        (c[2] as { decision?: string } | undefined)?.decision === 'block',
    );
    expect(blockCalls.length).toBe(0);
    // Do not increment output_safety_block_total; guide review is not a hard block.
    const blockTotalCalls = counterSpy.mock.calls.filter(
      (c) => c[0] === 'output_safety_block_total',
    );
    expect(blockTotalCalls.length).toBe(0);
  });
  it('ignores a guide without an explicit Review and leaves the SR fallback active', async () => {
    const { inner } = makeSink();
    const writer = new LocalOutputSafetyEventWriter(inner, {
      checkText: async () => ({
        pass: false,
        errorKind: 'rejected',
        guide_prompt: SENTINEL_GUIDE_PROMPT,
      }),
      chunkThreshold: 0,
    });
    await writer.pushRuntime(contentChunk('legacy rejected draft'));
    expect(writer.blocked).toBe(true);
    expect(writer.immediateBlock).toBe(false);
    expect(writer.guideReviewed).toBe(false);
    expect(writer.consumeGuidePrompt()).toBeUndefined();
  });

  it.each([
    { action: undefined, instruction: OUTPUT_REVISION_INSTRUCTION },
    { action: 'guide' as const, instruction: SENTINEL_GUIDE_PROMPT },
  ])(
    'uses the correct regeneration instruction for a refusal with action $action',
    async ({ action, instruction }) => {
      const prompts: string[] = [];
      let reviews = 0;
      const reviewContent = async (): Promise<SafetyCheckResult> =>
        reviews++ === 0
          ? { pass: false, action, errorKind: 'rejected', guide_prompt: SENTINEL_GUIDE_PROMPT }
          : { pass: true };
      const piRunner: LocalTurnRunner = {
        async runTurn(input) {
          prompts.push(input.systemPrompt);
          await input.eventWriter.pushRuntime(finalMessageEvent('draft'));
        },
      };
      const host = new LocalRuntimeHost({ piRunner, reviewContent });
      const output = await host.runTurn({
        sessionId: 'ses_1',
        turnId: 'turn_1',
        workspaceDir: '/tmp/workspace',
        systemPrompt: 'base prompt',
        userMessage: { text: 'hello' },
        llm: { model: {} as never },
        rewindPiHistory: async () => {},
      });
      expect(prompts).toEqual(['base prompt', `base prompt\n\n${instruction}`]);
      expect(output.retracted).toBe(false);
      expect(JSON.stringify(output.events)).not.toContain(SENTINEL_GUIDE_PROMPT);
    },
  );
});
