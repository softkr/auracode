import { toNavigationPlainText } from '@mavis/shared/navigation-text';
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

import { messageRows } from '../../../../infra/db/schema/messages.js';
import { INTERNAL_USER_SOURCES, SYNTHETIC_RESPONSE_MARKERS } from '../input-navigation/text.js';

/** 스니펫은 키워드 앞 20개, 뒤 60개 코드 포인트를 가져온다. */
const SNIPPET_BEFORE = 20;
const SNIPPET_AFTER = 60;
/** 본문에서 키워드를 찾지 못하면 스니펫은 앞에서부터 이만큼의 코드 포인트를 가져온다. */
const SNIPPET_FALLBACK = SNIPPET_BEFORE + SNIPPET_AFTER;

/**
 * Session에 텍스트가 `keyword`를 포함하는 메시지가 있는지 여부. 매칭에 `LIKE`를 쓰므로 ASCII 문자만 대소문자를 구분하지 않는다.
 * 사용자 눈에 보이는 대화 내용만 검색한다:
 * - 사용자가 직접 입력하거나 steer한 user 행: 내부 출처가 아니고, 사용자를 대신해 보낸 설문 답변이나 권한 답변도 아니다.
 * - 턴마다 텍스트가 있는 마지막 assistant 행, 즉 최종 답변. 도구 호출 전의 설명, 사고,
 *   도구 행, 카드는 검색하지 않는다.
 * - turn id가 없는 행은 user 행을 기준으로 여러 턴으로 나눈 뒤 같은 규칙으로 고른다.
 * 메시지 행은 `(session_id, role, id)`와 `(session_id, turn_id, role, id)` 두 인덱스로만 읽는다:
 * `data_json`이 차지하는 페이지가 커서, 메시지 테이블을 어떤 식으로든 스캔하면 테이블 전체를 읽게 된다.
 */
export function sessionHasMessageMatch(sessionId: SQLWrapper, keyword: string): SQL {
  const exists = matchingRowIds(sessionId, keyword).map((ids) => sql`EXISTS (${ids})`);
  return sql`(${sql.join(exists, sql` OR `)})`;
}

/**
 * Session에서 가장 최근에 일치한 메시지: `sessionHasMessageMatch`의 세 가지 후보 행 중 id가 가장 큰 것을 고르고,
 * 기본 키로 그 `msg_id`와 본문을 읽는다.
 */
export function latestMessageMatch(sessionId: string, keyword: string): SQL {
  const candidates = sql.join(matchingRowIds(sql.param(sessionId), keyword), sql` UNION ALL `);
  return sql`SELECT r.msg_id AS messageId, CAST(${text('r')} AS TEXT) AS text
    FROM ${messageRows} AS r
    WHERE r.id = (SELECT max(id) FROM (${candidates}))`;
}

/**
 * 일치한 메시지에서 키워드 앞뒤의 짧은 구간. 스니펫은 사람이 보는 것이므로 먼저 메시지 내비게이션과 같은 투영으로 본문을 읽기 좋은 텍스트로 바꾸며
 * (코드 펜스, 강조, 링크 등 Markdown 기호와 프로토콜 태그 제거), 코드 블록과 인라인 코드는 원문을 유지한다. 키워드 자체에
 * 이런 기호가 있어 읽기 좋은 텍스트에서 찾지 못하면 원문으로 되돌려 스니펫에 일치한 키워드가 반드시 들어가게 한다. `LIKE`처럼 키워드가
 * 처음 나오는 위치를 찾고 ASCII 문자만 대소문자를 구분하지 않는다. 코드 포인트 단위로 자르며, 잘린 쪽에는 `…`를 붙이고 공백은 하나로 줄인다.
 */
export function messageSnippet(content: string, keyword: string): string {
  const needle = keyword.trim();
  const readable = readableText(content);
  const shown =
    readable && (locate(readable, needle) >= 0 || locate(content, needle) < 0) ? readable : content;
  const found = locate(shown, needle);
  // 찾지 못하면 키워드가 맨 앞에 길이 0으로 있는 것으로 보고 뒤쪽을 더 많이 가져온다.
  const start = Math.max(found, 0);
  const end = found < 0 ? 0 : found + needle.length;
  const afterLimit = found < 0 ? SNIPPET_FALLBACK : SNIPPET_AFTER;
  const before = [...shown.slice(0, start)];
  const after = [...shown.slice(end)];
  const body = [
    ...before.slice(-SNIPPET_BEFORE),
    shown.slice(start, end),
    ...after.slice(0, afterLimit),
  ]
    .join('')
    .replace(/\s+/gu, ' ')
    .trim();
  return `${before.length > SNIPPET_BEFORE ? '…' : ''}${body}${after.length > afterLimit ? '…' : ''}`;
}

function locate(haystack: string, needle: string): number {
  return foldAsciiCase(haystack).indexOf(foldAsciiCase(needle));
}

/** 플레이스홀더는 사용자 정의 영역 문자를 쓴다. 본문에 원래 있던 이 두 문자는 플레이스홀더와 섞이지 않도록 먼저 제거한다. */
const CODE_OPEN = '\uE000';
const CODE_CLOSE = '\uE001';
const CODE_PLACEHOLDER_RE = /\uE000(\d+)\uE001/gu;
const FENCE_RE = /^[ \t]{0,3}(`{3,}|~{3,})/u;
const INLINE_CODE_RE = /(`+)(.+?)\1/gu;

/**
 * 메시지 내비게이션의 투영은 코드를 Markdown으로 처리한다. 예를 들어 밑줄이 있는 두 이름 사이를 기울임으로 보고 밑줄을 없앤다.
 * 그래서 먼저 펜스 코드 블록과 인라인 코드를 플레이스홀더로 바꾸고, 투영이 끝나면 원문으로 되돌린다(펜스와 백틱은 제거). 코드 블록의 언어
 * 표시는 코드 앞에 남겨 대화의 코드 블록 위에 보이는 것과 같게 한다. 그러지 않으면 표시에서만 일치할 때 스니펫이 펜스가 있는 원문으로 되돌아간다.
 */
function readableText(content: string): string {
  const code: string[] = [];
  const protect = (literal: string) =>
    `${CODE_OPEN}${code.push(literal.replace(/\s+/gu, ' ').trim()) - 1}${CODE_CLOSE}`;
  const lines = content
    .replace(/[\uE000\uE001]/gu, '')
    .replace(/\r\n?/gu, '\n')
    .split('\n');
  const prose: string[] = [];
  let fence: string | undefined;
  let body: string[] = [];
  for (const line of lines) {
    const marker = FENCE_RE.exec(line)?.[1];
    if (fence === undefined && marker) {
      fence = marker;
      const language = line.trim().slice(marker.length).trim().split(/\s+/u)[0];
      body = language ? [language] : [];
    } else if (fence === undefined) {
      prose.push(line.replace(INLINE_CODE_RE, (_match, _ticks, inner: string) => protect(inner)));
    } else if (marker?.startsWith(fence) && line.trim() === marker) {
      prose.push(protect(body.join('\n')));
      fence = undefined;
    } else {
      body.push(line);
    }
  }
  if (fence !== undefined) prose.push(protect(body.join('\n')));
  return toNavigationPlainText(prose.join('\n')).replace(
    CODE_PLACEHOLDER_RE,
    (_match, index: string) => code[Number(index)] ?? '',
  );
}

/** 본문이 키워드와 일치하는 후보 행 id. 세 종류: 사용자 입력, turn id가 있는 최종 답변, turn id가 없는 최종 답변. */
function matchingRowIds(sessionId: SQLWrapper, keyword: string): SQL[] {
  const pattern = `%${keyword.trim().replace(/[!%_]/gu, '!$&')}%`;
  return [
    typedInputIds(sessionId, pattern),
    matchingAnswerIds(turnAnswerIds(sessionId), pattern),
    matchingAnswerIds(turnlessAnswerIds(sessionId), pattern),
  ];
}

function typedInputIds(sessionId: SQLWrapper, pattern: string): SQL {
  const notSynthetic = SYNTHETIC_RESPONSE_MARKERS.map(
    (marker) => sql`AND instr(${text('u')}, ${marker}) = 0`,
  );
  return sql`SELECT u.id FROM ${messageRows} AS u
      INDEXED BY idx_local_runtime_message_rows_session_role_id
    WHERE u.session_id = ${sessionId} AND u.role = 'user'
      AND coalesce(u.source, ${field('u', '$.source')}, '') NOT IN ${INTERNAL_USER_SOURCES}
      AND coalesce(${field('u', '$.kind')}, 'steered_user') = 'steered_user'
      AND ${text('u')} LIKE ${pattern} ESCAPE '!'
      ${sql.join(notSynthetic, sql` `)}`;
}

/** 고른 답변 행은 기본 키로 읽고 그 텍스트만 매칭한다. */
function matchingAnswerIds(answerIds: SQL, pattern: string): SQL {
  return sql`SELECT m.id FROM ${messageRows} AS m
    WHERE m.id IN (${answerIds}) AND ${text('m')} LIKE ${pattern} ESCAPE '!'`;
}

/** assistant 행이 있는 턴마다 텍스트가 있는 마지막 assistant 행을 고른다. */
function turnAnswerIds(sessionId: SQLWrapper): SQL {
  return sql`SELECT (SELECT a.id FROM ${messageRows} AS a
        INDEXED BY idx_local_runtime_message_rows_turn_source
      WHERE a.session_id = ${sessionId} AND a.turn_id = t.turn_id AND a.role = 'assistant'
        AND ${answerText('a')}
      ORDER BY a.id DESC LIMIT 1)
    FROM ${messageRows} AS t INDEXED BY idx_local_runtime_message_rows_turn_source
    WHERE t.session_id = ${sessionId} AND t.turn_id IS NOT NULL AND t.role = 'assistant'
    GROUP BY t.turn_id`;
}

/**
 * turn id가 없는 행: 어떤 출처의 user 행이든, 그리고 Session 끝에서도 한 턴이 끝나며
 * 턴마다 직전 user 행 뒤에서 텍스트가 있는 마지막 assistant 행을 고른다.
 */
function turnlessAnswerIds(sessionId: SQLWrapper): SQL {
  return sql`SELECT (SELECT a.id FROM ${messageRows} AS a
        INDEXED BY idx_local_runtime_message_rows_turn_source
      WHERE a.session_id = ${sessionId} AND a.turn_id IS NULL AND a.role = 'assistant'
        AND a.id < b.hi
        AND a.id > coalesce((SELECT max(p.id) FROM ${messageRows} AS p
            INDEXED BY idx_local_runtime_message_rows_session_role_id
          WHERE p.session_id = ${sessionId} AND p.role = 'user' AND p.id < b.hi), 0)
        AND ${answerText('a')}
      ORDER BY a.id DESC LIMIT 1)
    FROM (SELECT u.id AS hi FROM ${messageRows} AS u
        INDEXED BY idx_local_runtime_message_rows_session_role_id
      WHERE u.session_id = ${sessionId} AND u.role = 'user'
      UNION ALL SELECT 9223372036854775807) AS b`;
}

/** 텍스트를 표시하는 assistant 행: 카드로 표시된 `kind`가 없고, 내용이 공백, 탭, 줄바꿈만은 아닌 것. */
function answerText(row: string): SQL {
  return sql`${field(row, '$.kind')} IS NULL
    AND length(trim(${text(row)}, char(32, 9, 10, 13))) > 0`;
}

/** 행 별칭에서 `data_json`의 필드 하나를 가져온다. JSON 형식이 잘못되면 오류를 내지 않고 NULL을 반환한다. */
function field(row: string, path: string): SQL {
  return sql.raw(
    `CASE WHEN json_valid(${row}.data_json) THEN json_extract(${row}.data_json, '${path}') END`,
  );
}

/** 행 별칭의 표시 텍스트: `msg_content`를 쓰고, 없으면 `msgContent`를 쓴다. */
function text(row: string): SQL {
  return sql.raw(`CASE WHEN json_valid(${row}.data_json) THEN coalesce(
    json_extract(${row}.data_json, '$.msg_content'), json_extract(${row}.data_json, '$.msgContent')
  ) END`);
}

/** `LIKE`는 ASCII 대문자만 소문자로 보고, 다른 문자는 있는 그대로 비교한다. */
function foldAsciiCase(value: string): string {
  return value.replace(/[A-Z]/gu, (letter) => letter.toLowerCase());
}
