/**
 * Memory V2와 Agent 런타임 사이의 브리지.
 *
 * 설계 계약(§5.14, §5.10)이 정의하는 것은 기억 내부의 port다. `MemoryAgentContribution`은
 * developer block과 도구만 알고, `MemoryTurnObserver`는 Turn의 시작 사실만 안다. 반면 런타임이
 * 소비하는 것은 자체 `AgentExtension`이다. 이 계층이 양방향 변환을 맡아 어느 쪽도 상대의 형태를 알 필요가 없게 한다.
 */
import {
  defineRuntimeTool,
  type AgentExtension,
  type ModelContextAssemblyCtx,
} from '@mavis/agent-runtime';
import type { RuntimeTool } from '@mavis/agent-core/tools';
import { Type } from '@sinclair/typebox';

import { MemoryAgentContributionAdapter } from './agent-contribution.js';
import type {
  GovernanceService,
  MemoryAgentContribution,
  MemoryAgentTool,
  MemoryToolInput,
  MemoryToolOutput,
  MemoryTurnObserver,
} from '../contracts.js';

/**
 * 같은 Turn에서 컨텍스트를 반복 조립하면 같은 prepare를 재사용해 중복 읽기와 중복 주입을 피한다.
 *
 * 깨우기(§5.10)와 인용 장부 기록(§5.7)도 여기에서 연결한다.
 * - `turn_start`는 런타임이 실제 Turn 하나를 조립한다는 사실이다. 진행 중인 Turn에 합류하는 steer는 발생시키지 않고,
 *   복구 재생은 turnId 중복 제거로 막는다. Host가 일반 사용자 입력이라는 사실을 제공하며, 자동 이어 실행은 깨우기를 일으키지 않는다.
 * - `after_llm_call`은 완성된 메시지를 전달하기 전에 `<memory-used/>` 마커를 해석해 제거한다. 하류(UI와
 *   기록)는 순수 텍스트만 보고, 출처 세션은 recordTurnUsage로 넘겨 장부에 남긴다.
 */
export function createMemoryAgentExtension(
  contribution: MemoryAgentContribution,
  observer?: MemoryTurnObserver,
  nowMs: () => number = () => Date.now(),
): AgentExtension {
  const turns = new Map<string, ReturnType<MemoryAgentContribution['prepare']>>();

  const prepare = (context: ModelContextAssemblyCtx) => {
    const key = turnKey(context.sessionId, context.turnId);
    const existing = turns.get(key);
    if (existing) return existing;
    const created = contribution.prepare(context.sessionId);
    turns.set(key, created);
    return created;
  };

  return {
    id: 'memory-v2',
    description: 'Turn-scoped Memory V2 summary injection and layered read tools.',
    init(api) {
      api.contributeSystemPrompt(async (context) =>
        (await prepare(context)).developerBlocks.join('\n\n'),
      );
      api.registerTool(async (context) => (await prepare(context)).tools.map(toRuntimeTool));
      api.on('turn_start', async (event) => {
        // best-effort: 기억 경로의 실패가 Turn 실행에 영향을 주면 안 된다(§5.10).
        try {
          await observer?.observeTurnStart({
            sessionId: event.sessionId,
            turnId: event.turnId,
            isOrdinaryInputTurn: event.isOrdinaryInputTurn === true,
            isUserAuthoredInput: event.isUserAuthoredInput === true,
            startedAtMs: nowMs(),
          });
        } catch {
          // 무시: 놓친 깨우기는 다음 Turn이 보충한다.
        }
      });
      api.on('after_llm_call', async (input) => {
        try {
          const text = assistantText(input.message);
          if (!text.includes('<memory-used')) return undefined;
          const { cleanText, sourceSessionIds } =
            MemoryAgentContributionAdapter.extractUsageMarker(text);
          if (sourceSessionIds.length > 0) {
            await contribution.recordTurnUsage({
              sessionId: input.sessionId,
              sourceSessionIds,
              completedAtMs: nowMs(),
            });
          }
          // 장부에 남길 내용이 있든 없든 마커는 전달 텍스트에 들어가지 않는다(§5.7 인용 프로토콜).
          return { type: 'replaceText' as const, text: cleanText };
        } catch {
          return undefined;
        }
      });
      api.on('turn_end', (event) => {
        // 이번 Turn의 캐시만 해제한다. §5.7의 읽기는 스냅샷을 잡지 않으므로 추가 release가 필요 없다.
        turns.delete(turnKey(event.sessionId, event.turnId));
      });
    },
  };
}

/** 답변의 표시 텍스트 블록을 이어 붙인다. thinking과 toolCall은 인용 프로토콜에 참여하지 않는다. */
function assistantText(message: {
  readonly content: readonly { readonly type: string; readonly text?: string }[];
}): string {
  return message.content
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n');
}

/**
 * Session 삭제 훅.
 *
 * `onSessionDeleted`는 `requestSessionId`만 받아 범위를 직접 해석하므로, 세션 행이 아직
 * 남아 있을 때 호출해야 한다. 해석을 마친 뒤 실제 삭제를 실행한다. 기억 쪽 실패는 세션 삭제를 막지 않는다. 사용자의 삭제 의도가 우선이며,
 * 남은 상태는 Reconciler가 수렴시킨다.
 */
export function createMemorySessionDeletionHook(governance: GovernanceService): {
  deleteSession(input: {
    readonly sessionId: string;
    readonly requestedAtMs: number;
    readonly deleteOwnedSession: () => Promise<void>;
  }): Promise<unknown>;
} {
  return {
    async deleteSession(input) {
      try {
        await governance.onSessionDeleted({ requestSessionId: input.sessionId });
      } catch {
        // 무시: 기억 상태 정리 실패가 사용자의 세션 삭제를 막아서는 안 된다.
      }
      await input.deleteOwnedSession();
      return undefined;
    },
  };
}

function toRuntimeTool(tool: MemoryAgentTool): RuntimeTool {
  const schema = TOOL_SCHEMAS[tool.name];
  return defineRuntimeTool({
    name: tool.name,
    // Grouped under `memory` so loading `memory-manage` names them together.
    // No `loading`, so they stay in the per-turn list and the Skill gate,
    // which only guards on-demand tools, never stands in front of them.
    namespace: 'memory',
    description: tool.description,
    schema,
    source: 'builtin',
    execute: async (context, input) =>
      toToolResult(
        tool.name,
        await tool.execute({ ...(input as object), tool: tool.name } as MemoryToolInput, {
          requestSessionId: context.sessionId,
          toolCallId: context.toolCallId ?? '',
          turnId: context.turnId,
        }),
      ),
  });
}

/** 도구 이름은 고정 열거이고 schema는 정적으로 바인딩한다. 동적 등록은 열지 않는다(§5.14, §5.18). */
const TOOL_SCHEMAS = {
  memories_search: Type.Object(
    { query: Type.String(), path: Type.Optional(Type.String()) },
    { additionalProperties: false },
  ),
  memories_read: Type.Object(
    { path: Type.String(), line_offset: Type.Optional(Type.Integer({ minimum: 1 })) },
    { additionalProperties: false },
  ),
  memories_add_ad_hoc_note: Type.Object({ note: Type.String() }, { additionalProperties: false }),
} as const;

function toToolResult(name: MemoryAgentTool['name'], output: MemoryToolOutput) {
  const text =
    output.status === 'ok'
      ? JSON.stringify(output.result)
      : JSON.stringify({ code: output.code, message: output.message });
  return {
    tool_name: name,
    text,
    content: [{ type: 'text' as const, text }],
    details: { ...output },
    ...(output.status === 'failed' ? { isError: true as const } : {}),
  };
}

function turnKey(sessionId: string, turnId: string): string {
  return `${sessionId}\0${turnId}`;
}
