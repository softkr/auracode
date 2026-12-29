import { defineRuntimeTool } from '@mavis/agent-core/tools';
import { Type } from '@sinclair/typebox';

import { BUNNY_AGENT_NAME } from '../contracts.js';
import type { BunnyConversationSearch } from './conversation-search.service.js';

const CONVERSATION_SEARCH_TOOL_NAME = 'conversation_search';
const CONVERSATION_READ_TOOL_NAME = 'conversation_read';
/** The two conversation tools, as `bunny_conversation_tool_ms` labels them. */
type ConversationTool = typeof CONVERSATION_SEARCH_TOOL_NAME | typeof CONVERSATION_READ_TOOL_NAME;

const SEARCH_DESCRIPTION =
  'Bunny 메인 대화의 더 이른 원문을 검색합니다. 당신과 사용자의 보이는 텍스트, 설문 답변, 작업 회신의 목표와 카드 결론, 첨부 파일 이름과 설명이 대상입니다. 언제 찾는지는 시스템 프롬프트의 <continuity>를 보세요. query에는 구별력 있는 단어 2–3개를 쓰세요. 파일 이름, 숫자나 버전 번호, 사람 이름, 저장소 이름, 업무 이름, 오류 원문을 쓰고, 막연한 단어는 쓰지 마세요. 단어가 적을수록 안정적으로 찾습니다. 대화에 실제로 나온 표현을 쓰고, 자신의 요약으로 바꾸지 마세요. “검색 단서”의 키워드는 가장 구별력 있는 두세 개만 고르고, 한 줄을 통째로 넣지 마세요. 같은 일을 다르게 말했을 수 있으면 OR로 두 표현을 모두 쓰세요. 공백으로 구분한 단어는 기본적으로 모두 나와야 하고, OR는 어느 하나라도 나오는 것을 뜻하며, 따옴표 안은 한 단어로 칩니다. “지난주” “지난달”은 먼저 since/until(YYYY-MM-DD)로 환산하세요. 일치한 총수, 월별 분포와 앞의 8개 조각을 반환하며, next_cursor로 다음 페이지를 봅니다. 정렬이나 요약에 관한 질문은 대화 초기부터 찾아 뒤로 넘기고, 뒤집혔는지 검증할 때는 찬성과 반대 양쪽을 모두 찾으세요. `relaxed: true`는 반환 필드로, 모든 단어를 동시에 담은 메시지가 없어 결과가 일부 단어만 담고 있다는 뜻입니다. 입력 매개변수로 넘기지 마세요.';

const READ_DESCRIPTION =
  'message_id(conversation_search나 변경분 블록의 “관련 있을 수 있는 이전 대화”에서 얻음)로 메인 대화 원문을 앞뒤 메시지 각각 최대 3개와 함께 읽습니다. 다 담지 못한 인접 메시지는 생략된 개수만 알려 줍니다. 첨부가 있는 메시지는 자산 ID, 파일 이름과 설명을 나열하며, 원본을 보려면 자산 ID로 읽으세요. 메시지가 너무 길면 한 부분만 반환하고 next_offset을 알려 주므로, offset으로 끝까지 이어서 읽으세요.';

const searchSchema = Type.Object(
  {
    query: Type.String({ minLength: 1, maxLength: 200 }),
    since: Type.Optional(Type.String({ description: '시작 시간, YYYY-MM-DD 또는 ISO 시간' })),
    until: Type.Optional(Type.String({ description: '종료 시간(포함), YYYY-MM-DD 또는 ISO 시간' })),
    space: Type.Optional(Type.String({ description: '업무 ID' })),
    task: Type.Optional(Type.String({ description: '작업 세션 ID' })),
    role: Type.Optional(
      Type.Union([Type.Literal('user'), Type.Literal('assistant'), Type.Literal('report')], {
        description: 'user 사용자; assistant 당신 자신; report 작업 회신',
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
