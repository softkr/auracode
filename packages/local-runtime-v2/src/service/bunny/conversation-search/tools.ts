import { defineRuntimeTool } from '@mavis/agent-core/tools';
import { Type } from '@sinclair/typebox';

import { BUNNY_AGENT_NAME } from '../contracts.js';
import type { BunnyConversationSearch } from './conversation-search.service.js';

const CONVERSATION_SEARCH_TOOL_NAME = 'conversation_search';
const CONVERSATION_READ_TOOL_NAME = 'conversation_read';
/** The two conversation tools, as `bunny_conversation_tool_ms` labels them. */
type ConversationTool = typeof CONVERSATION_SEARCH_TOOL_NAME | typeof CONVERSATION_READ_TOOL_NAME;

const SEARCH_DESCRIPTION =
  'Search the earlier original text of Bunny\'s main conversation: the visible text of you and the user, questionnaire answers, the goals and card conclusions of task reports, and attachment names and descriptions. For when to search, see <continuity> in the system prompt. Put 2–3 distinctive words in query: a file name, a number or version, a person\'s name, a repository name, a matter name, or the exact text of an error; no vague words. The fewer the words, the more reliable the search. Use words that actually appeared in the conversation, in the language they were written in, not your own summary of them. From the keywords under “Search clues”, pick only the two or three most distinctive; do not paste a whole line. If the same thing may have been said in different ways, join both wordings with OR. Words separated by spaces must all appear by default, OR means any one of them, and text in quotation marks counts as one word. First convert “last week” or “last month” into since/until (YYYY-MM-DD). Returns the total number of matches, their distribution by month and the first 8 snippets; use next_cursor for the next page. For questions about ordering or summarizing, search from the beginning of the conversation and page forward; to check whether something was overturned, search for both sides, for and against. `relaxed: true` is a field of the result: no message holds all the words, so the results hold only some of them. Do not pass it as an input parameter.';

const READ_DESCRIPTION =
  'Read the original text of the main conversation by message_id (from conversation_search or from “Possibly related earlier conversation” in a delta block), with up to 3 messages before and after it. For adjacent messages that do not fit, only the number left out is given. A message with attachments lists their asset IDs, file names and descriptions; to see an original, read it by asset ID. If a message is too long, only part of it is returned together with next_offset; read on with offset until the end.';

const searchSchema = Type.Object(
  {
    query: Type.String({ minLength: 1, maxLength: 200 }),
    since: Type.Optional(Type.String({ description: 'Start time, YYYY-MM-DD or ISO time' })),
    until: Type.Optional(Type.String({ description: 'End time (inclusive), YYYY-MM-DD or ISO time' })),
    space: Type.Optional(Type.String({ description: 'Matter ID' })),
    task: Type.Optional(Type.String({ description: 'Task session ID' })),
    role: Type.Optional(
      Type.Union([Type.Literal('user'), Type.Literal('assistant'), Type.Literal('report')], {
        description: 'user: the user; assistant: you; report: task reports',
      }),
    ),
    cursor: Type.Optional(Type.String()),
  },
  { additionalProperties: false },
);

const readSchema = Type.Object(
  {
    message_id: Type.String({ minLength: 1 }),
    around: Type.Optional(Type.Integer({ minimum: 0, maximum: 3 })),
    offset: Type.Optional(Type.Integer({ minimum: 0 })),
  },
  { additionalProperties: false },
);

interface Identity {
  readonly sessionId: string;
  readonly turnId: string;
  readonly agentName: string;
}

/** Bound per turn, only in Bunny's current main conversation; forks get neither tool. */
export function createConversationSearchTools(
  search: BunnyConversationSearch,
  identity: Identity,
  /**
   * One search or read finished, called directly or from `run_code`: its tool, how long it
   * took (spec 18.1's latency budget) and the Turn it ran in.
   */
  finished?: (
    tool: ConversationTool,
    ms: number,
    turn: { readonly sessionId: string; readonly turnId: string },
  ) => void,
) {
  if (identity.agentName !== BUNNY_AGENT_NAME || !search.isMainSession(identity.sessionId))
    return [];
  const requireIdentity = (context: { sessionId?: string; turnId?: string }) => {
    if (context.sessionId !== identity.sessionId || context.turnId !== identity.turnId)
      throw new Error('Wrong Bunny conversation search execution context');
    return identity.sessionId;
  };
  const measured = <T>(tool: ConversationTool, run: () => T): T => {
    const startedAt = performance.now();
    try {
      return run();
    } finally {
      finished?.(tool, performance.now() - startedAt, identity);
    }
  };
  return [
    defineRuntimeTool({
      name: CONVERSATION_SEARCH_TOOL_NAME,
      source: 'builtin',
      description: SEARCH_DESCRIPTION,
      schema: searchSchema,
      async execute(context, args, signal) {
        signal?.throwIfAborted();
        const sessionId = requireIdentity(context);
        const result = measured(CONVERSATION_SEARCH_TOOL_NAME, () =>
          search.search(sessionId, {
            query: args.query,
            ...(args.since ? { since: args.since } : {}),
            ...(args.until ? { until: args.until } : {}),
            ...(args.space ? { spaceId: args.space } : {}),
            ...(args.task ? { taskId: args.task } : {}),
            ...(args.role ? { role: args.role } : {}),
            ...(args.cursor ? { cursor: args.cursor } : {}),
          }),
        );
        return textResult(CONVERSATION_SEARCH_TOOL_NAME, result);
      },
    }),
    defineRuntimeTool({
      name: CONVERSATION_READ_TOOL_NAME,
      source: 'builtin',
      description: READ_DESCRIPTION,
      schema: readSchema,
      async execute(context, args, signal) {
        signal?.throwIfAborted();
        const sessionId = requireIdentity(context);
        const result = measured(CONVERSATION_READ_TOOL_NAME, () =>
          search.read(sessionId, {
            messageId: args.message_id,
            ...(args.around !== undefined ? { around: args.around } : {}),
            ...(args.offset !== undefined ? { offset: args.offset } : {}),
          }),
        );
        return textResult(CONVERSATION_READ_TOOL_NAME, result);
      },
    }),
  ];
}

function textResult(toolName: string, value: unknown) {
  const text = JSON.stringify(value);
  return { tool_name: toolName, text, content: [{ type: 'text' as const, text }] };
}
