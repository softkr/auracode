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
      "Write or change Bunny's main memory; it takes effect from the next Turn. action: add a new entry, update an entry, forget an entry (it is deleted, and the background does not record it again). update/forget require entry_id; add requires type; add/update require content and basis. type: 프로필 (profile), 성향 (tendencies), 방식 (ways of working), 위치 (location). basis: 사용자 원문 (user's own words), 사용자 확인 (confirmed by the user). example is a real situation; quote is a fragment of the user's own words. The system records the source. Returns the entry ID and content. If an entry of the same kind already exists, use update.",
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
