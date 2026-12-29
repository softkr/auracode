import { createHash } from 'node:crypto';

import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';

import type { AppDb } from '../../../../infra/db/client.js';
import { projects } from '../../../../infra/db/schema/projects.js';
import { sessionFtsKeys, sessions } from '../../../../infra/db/schema/sessions.js';
import {
  latestMessageMatch,
  messageSnippet,
  sessionHasMessageMatch,
} from '../../messages/repo/search-match.js';
import { isPrimarySessionAgentName, PRIMARY_SESSION_AGENT_NAMES } from '../agent-name.js';
import { sessionInVisibleProject } from '../../shared/project-removal.js';
import type { SessionRecord, SessionSearchMessageMatch } from './contract.js';
import {
  projectKeySql,
  projectKeysPredicate,
  workspaceDirsPredicate,
} from './drizzle/list-predicates.js';
import { recencyCursorPredicate, recencyOrder, type RecencyCursor } from './pagination.js';

/** 어떤 Session이 검색에 참여하는지 정하는 조건. 제목과 내용 두 단계가 공유한다. */
interface SessionSearchScope {
  readonly agentName?: string;
  readonly workspaceDirs?: readonly string[];
  readonly projectKeys?: readonly string[];
  readonly includeArchived?: boolean;
}

interface SessionSearchOptions extends SessionSearchScope {
  readonly keyword: string;
  readonly limit: number;
  readonly cursor?: string;
}

export interface SessionSearchIdPage {
  readonly sessionIds: readonly string[];
  readonly hasMore: boolean;
  readonly nextCursor?: string;
  readonly messageMatches?: readonly SessionSearchMessageMatch[];
}

/**
 * 제목 일치와 그 뒤의 내용 일치는 모두 Session 목록의 최근 갱신 순서로 페이지를 넘기며, `after`는 이 페이지 마지막 Session
 * 의 위치다. 내용 커서에 위치가 없으면 제목 일치가 앞 페이지를 정확히 채웠고 내용 일치는 처음부터 시작한다는 뜻이다.
 */
interface SessionSearchCursor {
  readonly kind: 'title' | 'content';
  readonly after?: RecencyCursor;
}

interface RecencyRow {
  readonly sessionId: string;
  readonly updatedAtMs: number;
  readonly createdAtMs: number | null;
}

export function writeSessionSearchDocument(db: AppDb, record: SessionRecord): void {
  db.insert(sessionFtsKeys).values({ sessionId: record.sessionId }).onConflictDoNothing().run();
  const key = db
    .select({ rowId: sessionFtsKeys.ftsRowId })
    .from(sessionFtsKeys)
    .where(eq(sessionFtsKeys.sessionId, record.sessionId))
    .get();
  if (!key) throw new Error(`Session FTS key missing for ${record.sessionId}`);
  db.run(sql`DELETE FROM local_runtime_sessions_fts WHERE rowid = ${key.rowId}`);
  db.run(sql`INSERT INTO local_runtime_sessions_fts(
      rowid, session_id, session_id_terms, agent_name_terms, title_terms,
      workspace_dir_terms, purpose_terms, status_terms, session_type_terms
    ) VALUES (
      ${key.rowId}, ${record.sessionId}, ${toSessionSearchTerms(record.sessionId)},
      ${toSessionSearchTerms(record.agentName)}, ${toSessionSearchTerms(record.title)},
      ${toSessionSearchTerms(record.workspaceDir)}, ${toSessionSearchTerms(record.purpose)},
      ${toSessionSearchTerms(record.status)}, ${toSessionSearchTerms(record.sessionType)}
    )`);
}

export function deleteSessionSearchDocument(db: AppDb, sessionId: string): void {
  const key = db
    .select({ rowId: sessionFtsKeys.ftsRowId })
    .from(sessionFtsKeys)
    .where(eq(sessionFtsKeys.sessionId, sessionId))
    .get();
  if (key) db.run(sql`DELETE FROM local_runtime_sessions_fts WHERE rowid = ${key.rowId}`);
}

/**
 * 검색의 첫 단계: 제목 검색 문서가 키워드와 일치한 Session을 Session 목록과 같은 최근 갱신 순서로 나열한다
 * (요구 사항은 “제목 일치 우선, 같은 등급은 갱신 시각 내림차순”). FTS 하위 쿼리는 한 번만 계산하고, 이후 최근 갱신 인덱스를 따라
 * Session을 순회하며 일치 집합에 있는 처음 `limit + 1`개를 가져온다.
 */
export function searchSessionIds(db: AppDb, options: SessionSearchOptions): SessionSearchIdPage {
  const keyword = normalizeSearchText(options.keyword);
  const query = toSessionSearchMatch(keyword);
  if (!query) return { sessionIds: [], hasMore: false };
  const fingerprint = searchFingerprint(options);
  const cursor = decodeSearchCursor(options.cursor, fingerprint);
  // 내용 커서는 제목 일치를 모두 반환한 뒤에만 발급된다.
  if (cursor?.kind === 'content') return { sessionIds: [], hasMore: false };
  // 단항 플러스로 이 조건을 인덱스 선택에서 제외한다: FTS 일치에서 Session을 역으로 찾으면 최근 갱신 순서를 임시로 정렬해야 한다.
  const rows = recencySearchRows(db, options, cursor?.after, [
    sql`+${sessions.sessionId} IN (${titleMatchSessionIds(query)})`,
  ]);
  const page = rows.slice(0, options.limit);
  const hasMore = rows.length > options.limit;
  return {
    sessionIds: page.map(({ sessionId }) => sessionId),
    hasMore,
    ...(hasMore ? { nextCursor: encodeSearchCursor('title', page.at(-1), fingerprint) } : {}),
    // 제목이 일치한 세션의 본문도 일치하면 똑같이 스니펫을 담아, 화면에서 제목과 본문의 일치를 모두 볼 수 있게 한다.
    messageMatches: page.flatMap(({ sessionId }) =>
      sessionMessageMatch(db, sessionId, options.keyword),
    ),
  };
}

/**
 * 검색의 두 번째 단계로, 모든 제목 일치 뒤에 이어진다: `sessionHasMessageMatch` 기준으로 키워드와 일치하는 메시지가 있지만
 * 제목 검색 문서는 일치하지 않은 Session을 찾아 Session 목록의 최근 갱신 순서로 나열한다. 최근 갱신 인덱스를 따라 Session을 하나씩
 * 순회하며, 각각 메시지 행 인덱스로 검사해 `limit + 1`개의 Session이 일치할 때까지 진행한다.
 */
export function searchSessionContentIds(
  db: AppDb,
  options: SessionSearchOptions,
): SessionSearchIdPage {
  const keyword = normalizeSearchText(options.keyword);
  const query = toSessionSearchMatch(keyword);
  if (!query) return { sessionIds: [], hasMore: false };
  const fingerprint = searchFingerprint(options);
  const cursor = decodeSearchCursor(options.cursor, fingerprint);
  const rows = recencySearchRows(
    db,
    options,
    cursor?.kind === 'content' ? cursor.after : undefined,
    [
      sql`${sessions.sessionId} NOT IN (${titleMatchSessionIds(query)})`,
      sessionHasMessageMatch(sessions.sessionId, options.keyword),
    ],
  );
  const page = rows.slice(0, options.limit);
  const hasMore = rows.length > options.limit;
  return {
    sessionIds: page.map(({ sessionId }) => sessionId),
    hasMore,
    ...(hasMore ? { nextCursor: encodeSearchCursor('content', page.at(-1), fingerprint) } : {}),
    messageMatches: page.flatMap(({ sessionId }) =>
      sessionMessageMatch(db, sessionId, options.keyword),
    ),
  };
}

/** 두 단계가 공유하는 순회: 검색 가능한 Session을 커서 위치부터 최근 갱신 순서로 내려가며 조건을 만족하는 처음 `limit + 1`개를 가져온다. */
function recencySearchRows(
  db: AppDb,
  options: SessionSearchOptions,
  after: RecencyCursor | undefined,
  match: readonly SQL[],
): RecencyRow[] {
  return db
    .select({
      sessionId: sessions.sessionId,
      updatedAtMs: sessions.updatedAtMs,
      createdAtMs: sessions.createdAtMs,
    })
    .from(sessions)
    .where(and(searchableSessionPredicate(options), recencyCursorPredicate(after), ...match))
    .orderBy(...recencyOrder())
    .limit(options.limit + 1)
    .all();
}

/** 제목 검색 문서가 키워드와 일치한 Session id. */
function titleMatchSessionIds(query: string): SQL {
  return sql`SELECT session_id FROM local_runtime_sessions_fts
    WHERE local_runtime_sessions_fts MATCH ${query}`;
}

/** 이 페이지 Session이 속한 프로젝트의 key. 세션 테이블을 `project_id`로 프로젝트 테이블과 조인해 한 번에 읽으며, 키는 sessionId다. */
export function sessionProjectKeys(
  db: AppDb,
  records: readonly SessionRecord[],
): Readonly<Record<string, string>> {
  if (records.length === 0) return {};
  return Object.fromEntries(
    db
      .select({ sessionId: sessions.sessionId, projectKey: projectKeySql() })
      .from(sessions)
      .innerJoin(projects, eq(projects.projectId, sessions.projectId))
      .where(
        inArray(
          sessions.sessionId,
          records.map(({ sessionId }) => sessionId),
        ),
      )
      .all()
      .map(({ sessionId, projectKey }) => [sessionId, projectKey]),
  );
}

/** 이 페이지의 각 Session을 인덱스로 한 번 더 조회해 가장 최근에 일치한 메시지를 가져온다. 본문이 일치하지 않으면 없다. */
function sessionMessageMatch(
  db: AppDb,
  sessionId: string,
  keyword: string,
): SessionSearchMessageMatch[] {
  const row = db.get<{ messageId: string; text: string } | undefined>(
    latestMessageMatch(sessionId, keyword),
  );
  return row
    ? [{ sessionId, messageId: row.messageId, snippet: messageSnippet(row.text, keyword) }]
    : [];
}

/**
 * 제목 검색과 내용 검색이 반환하는 Session, 즉 사용자가 사이드바에서 볼 수 있는 Session: 사이드바에서 제거된 프로젝트의
 * 작업은 제외한다. 이어서 필터 조건으로 좁힌다: 선택한 작업 디렉터리만 보고, 보관 항목 포함을 요구하면 더 이상 보관을 제외하지 않는다.
 */
function searchableSessionPredicate(scope: SessionSearchScope): SQL {
  // 프로젝트 key는 사이드바의 프로젝트와 같다. 전달하면 그것을 따르고, 작업 디렉터리는 아직 프로젝트 key를 모르는 이전 호출자용이다.
  const workspaces = scope.projectKeys?.length
    ? projectKeysPredicate(scope.projectKeys)
    : workspaceDirsPredicate(scope.workspaceDirs);
  return sql`${sessions.columnarVersion} = 3
    ${scope.includeArchived ? sql`` : sql`AND ${sessions.archived} = 0`}
    AND ${sessions.visibility} <> 'hidden'
    AND ${sessions.sessionKind} NOT IN ('peek', 'cron')
    AND ${sessionInVisibleProject()}
    ${primaryAgentSearchPredicate(scope.agentName)}
    ${workspaces ? sql`AND ${workspaces}` : sql``}`;
}

function primaryAgentSearchPredicate(agentName: string | undefined): SQL {
  if (!agentName) return sql``;
  // 단항 플러스로 이름 두 개가 든 IN을 인덱스 선택에서 제외한다: 이름별로 구간을 나눠 인덱스를 타면 최근 갱신 순서를 임시로 정렬해야 한다.
  return isPrimarySessionAgentName(agentName)
    ? sql`AND +${sessions.agentName} IN (${PRIMARY_SESSION_AGENT_NAMES[0]}, ${PRIMARY_SESSION_AGENT_NAMES[1]})`
    : sql`AND ${sessions.agentName} = ${agentName}`;
}

function toSessionSearchTerms(value: string | null | undefined): string {
  if (!value) return '';
  return [...normalizeSearchText(value)]
    .map((character) => `c${character.codePointAt(0)?.toString(16) ?? ''}`)
    .join(' ');
}

function toSessionSearchMatch(keyword: string): string {
  const terms = toSessionSearchTerms(keyword);
  return terms ? `"${terms}"` : '';
}

function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase();
}

/**
 * 커서가 어느 검색에 속하는지 식별한다. 해시 대상은 사용자가 입력한 그대로의 키워드다: 메시지 텍스트는 글자 그대로,
 * 제목은 정규화된 형태로 매칭하므로 지문이 같으면 매칭 결과도 같다. 필터 조건도 포함하므로
 * 프로젝트나 보관 범위를 바꾸면 이전 커서는 무효가 된다. 필터가 없으면 지문은 이전과 같다.
 */
function searchFingerprint(options: SessionSearchOptions): string {
  const hash = createHash('sha256')
    .update(options.keyword.trim())
    .update('\u0000')
    .update(options.agentName ?? '');
  if (options.workspaceDirs?.length) {
    hash.update('\u0000workspaces\u0000').update(options.workspaceDirs.join('\u0000'));
  }
  if (options.projectKeys?.length) {
    hash.update('\u0000projects\u0000').update(options.projectKeys.join('\u0000'));
  }
  if (options.includeArchived) hash.update('\u0000archived');
  return hash.digest('base64url');
}

const CURSOR_KINDS = { title: 'search-title', content: 'search-content' } as const;

/** 제목 커서에는 항상 위치가 있다. 내용 커서에 위치가 없으면 제목 일치가 이 페이지를 채웠고 내용 일치는 처음부터 시작한다는 뜻이다. */
function encodeSearchCursor(
  kind: SessionSearchCursor['kind'],
  last: RecencyRow | undefined,
  fingerprint: string,
): string {
  // Session 쓰기와 v3 백필은 모두 created_at_ms를 반드시 저장한다. 여기의 폴백은 Session 목록 커서가
  // NULL을 디코딩할 때의 방식을 그대로 따른 것이다.
  const position = last
    ? { u: last.updatedAtMs, c: last.createdAtMs ?? last.updatedAtMs, s: last.sessionId }
    : {};
  return Buffer.from(
    JSON.stringify({ v: 1, k: CURSOR_KINDS[kind], f: fingerprint, ...position }),
  ).toString('base64url');
}

/** FTS 관련도로 페이지를 넘기던 이전 버전의 제목 커서(`k: 'search'`)는 더 이상 인정하지 않으며, 커서가 없는 것으로 보고 첫 페이지부터 시작한다. */
function decodeSearchCursor(
  value: string | undefined,
  fingerprint: string,
): SessionSearchCursor | undefined {
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString());
    if (!isRecord(parsed) || parsed.v !== 1 || parsed.f !== fingerprint) return undefined;
    return decodeSearchCursorBody(parsed);
  } catch {
    return undefined;
  }
}

function decodeSearchCursorBody(
  parsed: Readonly<Record<string, unknown>>,
): SessionSearchCursor | undefined {
  const kind = (['title', 'content'] as const).find((name) => CURSOR_KINDS[name] === parsed.k);
  if (!kind) return undefined;
  if (kind === 'content' && parsed.s === undefined) return { kind };
  const after = decodeRecencyPosition(parsed);
  return after ? { kind, after } : undefined;
}

function decodeRecencyPosition(
  parsed: Readonly<Record<string, unknown>>,
): RecencyCursor | undefined {
  if (
    !Number.isSafeInteger(parsed.u) ||
    !Number.isSafeInteger(parsed.c) ||
    typeof parsed.s !== 'string' ||
    !parsed.s
  ) {
    return undefined;
  }
  return {
    updatedAtMs: parsed.u as number,
    createdAtMs: parsed.c as number,
    sessionId: parsed.s,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
