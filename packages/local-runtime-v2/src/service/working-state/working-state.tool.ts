import { defineRuntimeTool } from '@mavis/agent-core/tools';
import { Type } from '@sinclair/typebox';
import type { WorkingStateEntry, WorkingStateSource } from './contracts.js';
import { WORKING_STATE_TOOL_NAME } from './contracts.js';
import type { WorkingStateService } from './working-state.service.js';

/** Where Bunny's tool call comes from; bound by composition to the Bunny main session. */
export interface WorkingStateToolSource {
  /** Throws unless the session is Bunny's active main conversation. */
  requireMain(sessionId: string): void;
  /** The latest message the user typed, the source of a front write. */
  latestUser(sessionId: string): { readonly messageId: string; readonly atMs: number } | undefined;
}

/** @internal Exported only for focused tests. */
export const WORKING_STATE_TOOL_DESCRIPTION = [
  'Reads and writes the working-state ledger (Recent agreements). For when to write and what does not belong in the ledger, see <memory> and <ask_user> in the system prompt.',
  'action: add creates an entry; kind and text are required. kind is one of correction, constraint, open_question, or context_gap (a decision already made but not yet written into the matter\'s context.md). scope defaults to global; only context_gap uses space:<matter ID>. expires_at is optional, an ISO 8601 time; the entry closes automatically when it is reached. When the user corrects you, write the new way in text and the rejected way in replaces. Write text in the language of the user\'s own words, and keep names, IDs, numbers and expressions containing names exactly as written, without translating them (do not turn “Atlas board” into “Atlas 보드”).',
  'update rewrites one current entry; entry_id and text are required. Write the complete current rule in text, exceptions included (for example “never cc customers on weekly reports; only the quarterly summary may cc them”). The old entry becomes superseded and the new entry is returned. close closes one current entry; entry_id and reason (answered, done or withdrawn) are required. answered and withdrawn also require note: for answered, the user\'s answer; for withdrawn, why the entry no longer applies. A closed entry stays listed in the ledger with its note for 7 more days. In the text and note of update and close, keep the names and IDs of the original entry, so it can still be found when someone asks for it by name.',
  'After writing a context_gap into “결정 사항” (decisions) of the matter\'s context.md with bunny_task_space_context_write, close that entry with close (done) in the same Turn.',
  'list is read-only, can filter by kind, scope and status (active, superseded, done), and returns the entries and the ledger revision. Use it to read all entries that were cut from the injected state because of length.',
  'The text, replaces and note written by add, update and close go through a content review before they are stored: the ledger is injected again every Turn, so a blocked expression in it would block every later Turn entirely, and by then nobody could rewrite it. When the review refuses, the entry is not written (not even partly), and only the position and length of the refused content are returned, never the text itself. Replace that part with neutral, general wording and retry.',
].join('\n');

function entryView(entry: WorkingStateEntry) {
  return {
    id: entry.id,
    kind: entry.kind,
    scope: entry.scope,
    text: entry.text,
    ...(entry.replaces ? { replaces: entry.replaces } : {}),
    ...(entry.expiresAtMs === undefined
      ? {}
      : { expires_at: new Date(entry.expiresAtMs).toISOString() }),
    ...(entry.supersedes ? { supersedes: entry.supersedes } : {}),
    status: entry.status,
    ...(entry.closeReason ? { close_reason: entry.closeReason } : {}),
    ...(entry.closeNote ? { close_note: entry.closeNote } : {}),
    author: entry.author,
    ...(entry.inferred ? { inferred: true } : {}),
    ...(entry.source ? { source_message_id: entry.source.messageId } : {}),
  };
}

function expiresAt(value: string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error('expires_at must be an ISO 8601 time');
  return ms;
}

interface WorkingStateToolArgs {
  readonly action: 'add' | 'update' | 'close' | 'list';
  readonly entry_id?: string;
  readonly kind?: string;
  readonly text?: string;
  readonly replaces?: string;
  readonly scope?: string;
  readonly expires_at?: string;
  readonly reason?: string;
  readonly note?: string;
  readonly status?: string;
}

function required<T>(value: T | undefined, message: string): T {
  if (value === undefined || value === '') throw new Error(message);
  return value;
}

type ActionRunner = (
  service: WorkingStateService,
  args: WorkingStateToolArgs,
  source: WorkingStateSource | undefined,
  signal: AbortSignal | undefined,
) => unknown | Promise<unknown>;

const ACTIONS: Record<WorkingStateToolArgs['action'], ActionRunner> = {
  list: (service, args) => ({
    revision: service.revision(),
    entries: service
      .list({ kind: args.kind, scope: args.scope, status: args.status })
      .map(entryView),
  }),
  add: async (service, args, source, signal) =>
    entryView(
      await service.add(
        {
          kind: required(args.kind, 'add requires kind and text'),
          text: required(args.text, 'add requires kind and text'),
          scope: args.scope,
          replaces: args.replaces,
          expiresAtMs: expiresAt(args.expires_at),
          source,
        },
        'front',
        signal,
      ),
    ),
  update: async (service, args, source, signal) =>
    entryView(
      await service.update(
        {
          id: required(args.entry_id, 'update requires entry_id and text'),
          text: required(args.text, 'update requires entry_id and text'),
          ...(args.replaces === undefined ? {} : { replaces: args.replaces }),
          ...(args.expires_at === undefined
            ? {}
            : { expiresAtMs: expiresAt(args.expires_at) ?? null }),
          source,
        },
        'front',
        signal,
      ),
    ),
  close: async (service, args, _source, signal) => {
    const reason = required(args.reason, 'close requires entry_id and reason');
    // The answer, or why a rule no longer applies, is lost unless it is written down here.
    const note =
      reason === 'done'
        ? args.note
        : required(
            args.note?.trim(),
            'close with answered or withdrawn requires note: the answer, or why it no longer applies',
          );
    return entryView(
      await service.close(
        required(args.entry_id, 'close requires entry_id and reason'),
        reason,
        'front',
        { note, signal },
      ),
    );
  },
};

/** Bunny's front tool over the ledger; bound only to Bunny's main conversation. */
export function createWorkingStateTool(
  service: WorkingStateService,
  source: WorkingStateToolSource,
  identity: { sessionId: string; turnId: string },
) {
  return defineRuntimeTool({
    name: WORKING_STATE_TOOL_NAME,
    source: 'builtin',
    description: WORKING_STATE_TOOL_DESCRIPTION,
    schema: Type.Object(
      {
        action: Type.Union([
          Type.Literal('add'),
          Type.Literal('update'),
          Type.Literal('close'),
          Type.Literal('list'),
        ]),
        entry_id: Type.Optional(Type.String({ minLength: 1, maxLength: 100 })),
        kind: Type.Optional(
          Type.Union(
            ['correction', 'constraint', 'open_question', 'context_gap'].map((kind) =>
              Type.Literal(kind),
            ),
          ),
        ),
        text: Type.Optional(Type.String({ minLength: 1, maxLength: 4000 })),
        replaces: Type.Optional(Type.String({ maxLength: 4000 })),
        scope: Type.Optional(Type.String({ maxLength: 200 })),
        expires_at: Type.Optional(Type.String({ maxLength: 64 })),
        reason: Type.Optional(
          Type.Union([Type.Literal('answered'), Type.Literal('done'), Type.Literal('withdrawn')]),
        ),
        note: Type.Optional(Type.String({ maxLength: 4000 })),
        status: Type.Optional(
          Type.Union([Type.Literal('active'), Type.Literal('superseded'), Type.Literal('done')]),
        ),
      },
      { additionalProperties: false },
    ),
    async execute(context, rawArgs, signal) {
      signal?.throwIfAborted();
      if (context.sessionId !== identity.sessionId || context.turnId !== identity.turnId)
        throw new Error('Wrong Bunny working_state execution context');
      source.requireMain(context.sessionId);
      const message = source.latestUser(context.sessionId);
      const origin = message
        ? { sessionId: context.sessionId, messageId: message.messageId, atMs: message.atMs }
        : undefined;
      const args = rawArgs as WorkingStateToolArgs;
      // The service reviews every text before it writes; a refusal throws here and Bunny reads
      // where the refused span sits (never its characters), so it can reword and retry.
      const result = await ACTIONS[args.action](service, args, origin, signal);
      const text = JSON.stringify(result);
      return { tool_name: WORKING_STATE_TOOL_NAME, text, content: [{ type: 'text', text }] };
    },
  });
}
