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
  '작업 상태 장부(최근 합의)를 읽고 씁니다. 언제 쓰고 무엇을 장부에 넣지 않는지는 시스템 프롬프트의 <memory>와 <ask_user>를 참고하세요.',
  'action: add는 추가이며 kind, text가 필수입니다. kind는 correction(정정), constraint(제약), open_question(답변 대기 질문), context_gap(이미 정했지만 아직 업무 context.md에 적지 않은 결정) 중 하나입니다. scope 기본값은 global이고 context_gap만 space:<업무 ID>를 사용합니다. expires_at은 선택이며 ISO 8601 시각이고, 기한이 되면 자동으로 닫힙니다. 사용자가 정정할 때는 text에 새 방식을, replaces에 부정된 방식을 쓰세요. text는 사용자가 쓴 말의 언어로 쓰고, 이름, 번호, 숫자, 이름이 들어간 표현은 원문 그대로 쓰며 번역하지 마세요(“Atlas board”를 “Atlas 보드”로 쓰지 않음).',
  'update는 현행 항목 하나를 고쳐 쓰며 entry_id, text가 필수입니다. text에는 완전한 현행 규칙을 쓰고 예외도 포함하세요(예: “주간 보고는 고객을 참조에 넣지 않으며, 분기 요약만 참조에 넣을 수 있음”). 이전 항목은 대체됨이 되고 새 항목이 반환됩니다. close는 현행 항목 하나를 닫으며 entry_id, reason(answered 답변됨, done 완료됨, withdrawn 철회)이 필수입니다. answered, withdrawn에는 note도 필수입니다. answered에는 사용자의 답변을, withdrawn에는 이 항목이 더 이상 적용되지 않는 이유를 쓰세요. 닫힌 항목은 note와 함께 장부에 7일 더 표시됩니다. update와 close의 text, note에는 원래 항목의 이름과 번호를 남겨야 나중에 이름으로 물었을 때 찾을 수 있습니다.',
  'context_gap은 bunny_task_space_context_write로 업무 context.md의 “결정 사항”에 쓴 뒤, 같은 턴에 close(done)로 이 항목을 닫으세요.',
  'list는 읽기 전용이며 kind, scope, status(active, superseded, done)로 거를 수 있고 항목과 장부 버전을 반환합니다. 분량 때문에 주입에서 잘린 항목은 이것으로 모두 읽으세요.',
  'add, update, close로 쓰는 text, replaces, note는 DB에 저장하기 전에 콘텐츠 심사를 거칩니다. 장부는 매 턴 다시 주입되므로, 차단된 표현이 들어가면 이후 매 턴이 통째로 막히고 그때는 아무도 고쳐 쓸 수 없습니다. 심사에 걸리면 이 항목은 기록되지 않으며(일부만 기록되지도 않음), 거부된 내용의 위치와 길이만 반환하고 원문은 보여 주지 않습니다. 그 부분을 중립적이고 개괄적인 표현으로 바꾼 뒤 다시 시도하세요.',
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
