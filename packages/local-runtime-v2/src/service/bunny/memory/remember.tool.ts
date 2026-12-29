import { defineRuntimeTool } from '@mavis/agent-core/tools';
import { Type } from '@sinclair/typebox';
import { BUNNY_AGENT_NAME } from '../contracts.js';
import type { BunnyMemoryService } from './memory.service.js';
import type { RememberInput } from './contracts.js';

export function createBunnyRememberTool(
  service: BunnyMemoryService,
  identity: { sessionId: string; turnId: string; agentName: string },
  /** A write finished: its action, and whether it wrote, found a duplicate or failed. */
  written?: (write: {
    readonly op: RememberInput['action'];
    readonly outcome: 'ok' | 'duplicate' | 'failed';
  }) => void,
) {
  return defineRuntimeTool({
    name: 'remember',
    source: 'builtin',
    description:
      'Bunny의 주 기억을 쓰거나 수정하며, 다음 턴부터 적용됩니다. action: add 새로 추가, update 고쳐 쓰기, forget 삭제(백그라운드에서 다시 기록하지 않음). update/forget에는 entry_id가 필수이고, add에는 type이 필수이며, add/update에는 content와 basis가 필수입니다. example은 실제 상황이고, quote는 사용자 원문 조각입니다. 출처는 시스템이 기록합니다. 항목 ID와 내용을 반환합니다. 같은 종류의 항목이 이미 있으면 update를 쓰세요.',
    schema: Type.Object(
      {
        action: Type.Union([Type.Literal('add'), Type.Literal('update'), Type.Literal('forget')]),
        entry_id: Type.Optional(Type.String({ pattern: '^m-[0-9]+$' })),
        type: Type.Optional(
          Type.Union(['프로필', '성향', '방식', '위치'].map((type) => Type.Literal(type))),
        ),
        content: Type.Optional(Type.String({ minLength: 1, maxLength: 2000 })),
        example: Type.Optional(Type.String({ maxLength: 2000 })),
        basis: Type.Optional(Type.Union([Type.Literal('사용자 원문'), Type.Literal('사용자 확인')])),
        quote: Type.Optional(Type.String({ maxLength: 2000 })),
      },
      { additionalProperties: false },
    ),
    async execute(context, args, signal) {
      signal?.throwIfAborted();
      if (
        identity.agentName !== BUNNY_AGENT_NAME ||
        context.sessionId !== identity.sessionId ||
        context.turnId !== identity.turnId
      )
        throw new Error('Wrong Bunny remember execution context');
      service.source.requireMain(context.sessionId);
      const message = service.source.latestUser(context.sessionId);
      if (!message) throw new Error('remember requires a user message');
      const input = args as RememberInput;
      let result: Awaited<ReturnType<typeof service.store.remember>>;
      try {
        result = await service.store.remember(input, `${context.sessionId}/${message.messageId}`);
      } catch (error) {
        written?.({ op: input.action, outcome: 'failed' });
        throw error;
      }
      written?.({ op: input.action, outcome: result.duplicate ? 'duplicate' : 'ok' });
      const text = JSON.stringify(result);
      return { tool_name: 'remember', text, content: [{ type: 'text', text }] };
    },
  });
}
