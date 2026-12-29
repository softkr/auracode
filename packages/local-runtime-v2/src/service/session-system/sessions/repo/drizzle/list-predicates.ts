import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import { projects } from '../../../../../infra/db/schema/projects.js';
import { sessions } from '../../../../../infra/db/schema/sessions.js';
import { normalizeAbsolutePath } from '../../../shared/path-normalization.js';
import { sessionAgentNamePredicate } from '../agent-name-predicate.js';
import type { SessionCountOptions, SessionListOptions } from '../contract.js';

export function sessionListPredicate(
  options: SessionListOptions | SessionCountOptions,
): SQL | undefined {
  return and(
    eq(sessions.columnarVersion, 3),
    listAgentPredicate(options),
    listRuntimePredicate(options),
    workspacePredicate(options.workspaceDir),
    workspaceDirsPredicate(options.workspaceDirs),
    workspaceRootsPredicate(options.workspaceRoots),
    projectKeysPredicate(options.projectKeys),
    requiredWorkspacePredicate(options.requireWorkspaceDir),
    listOriginPredicate(options),
    listParentPredicate(options),
    archivedPredicate(options.archived),
    listTypePredicate(options),
    listVisibilityPredicate(options),
    includedKindsPredicate(options.includeSessionKinds),
    excludedKindsPredicate(options.excludeSessionKinds),
    startsWithPredicate(options.includePurposePrefix),
    notStartsWithPredicate(options.excludePurposePrefix),
    listSearchPredicate(options),
  );
}

function listAgentPredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  return sessionAgentNamePredicate(options.agentName);
}

function listRuntimePredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  return 'runtime' in options && options.runtime
    ? eq(sessions.runtime, options.runtime)
    : undefined;
}

/** Windows 경로는 대소문자를 구분하지 않으므로 소문자로 비교한다. */
const WINDOWS_PATH = /^[A-Za-z]:[\\/]|^\\\\/u;

function workspacePredicate(workspaceDir: string | undefined): SQL | undefined {
  if (workspaceDir === undefined) return undefined;
  const normalized = normalizeAbsolutePath(workspaceDir);
  if (!normalized) return sql`0`;
  return WINDOWS_PATH.test(normalized)
    ? eq(sql<string>`lower(${sessions.workspaceDir})`, normalized.toLocaleLowerCase())
    : eq(sessions.workspaceDir, normalized);
}

/** 이 중 한 작업 디렉터리에 있음. 디렉터리마다 `workspaceDir`와 같은 규칙으로 비교한다. 빈 목록이면 제한하지 않는다. */
export function workspaceDirsPredicate(
  workspaceDirs: readonly string[] | undefined,
): SQL | undefined {
  return workspaceDirs?.length ? or(...workspaceDirs.map(workspacePredicate)) : undefined;
}

/** 작업 디렉터리가 이 중 한 디렉터리이거나 그 아래임. 디렉터리마다 `workspaceDir`와 같은 규칙으로 비교한다. 빈 목록이면 제한하지 않는다. */
function workspaceRootsPredicate(roots: readonly string[] | undefined): SQL | undefined {
  return roots?.length ? or(...roots.map(workspaceRootPredicate)) : undefined;
}

/** LIKE 대신 접두사를 비교해, 경로의 `%`, `_`가 와일드카드로 취급되지 않게 한다. 길이는 SQLite가 문자 단위로 센다. */
function workspaceRootPredicate(root: string): SQL {
  const normalized = normalizeAbsolutePath(root);
  if (!normalized) return sql`0`;
  const windows = WINDOWS_PATH.test(normalized);
  const separator = windows ? '\\' : '/';
  const value = windows ? normalized.toLocaleLowerCase() : normalized;
  const prefix = value.endsWith(separator) ? value : `${value}${separator}`;
  const column = windows ? sql`lower(${sessions.workspaceDir})` : sql`${sessions.workspaceDir}`;
  return sql`(${column} = ${value} OR substr(${column}, 1, length(${prefix})) = ${prefix})`;
}

/**
 * 이 중 한 프로젝트에 속하는 Session. 프로젝트 key는 사이드바, 프로젝트 인터페이스와 같다: 기본 프로젝트는 `default`, 작업 공간 프로젝트는
 * `workspace:<프로젝트 디렉터리>`(worktree는 이미 메인 저장소로 귀속). Session과 프로젝트의 대응 관계는 `project_id`다.
 */
export function projectKeysPredicate(projectKeys: readonly string[] | undefined): SQL | undefined {
  if (!projectKeys?.length) return undefined;
  // 단항 플러스로 인덱스 선택에서 제외한다: 프로젝트 인덱스에서 세션을 역으로 찾으면 최근 갱신 순서를 임시로 정렬해야 한다.
  return sql`+${sessions.projectId} IN (SELECT ${projects.projectId} FROM ${projects}
    WHERE ${projectKeySql()} IN (SELECT value FROM json_each(${JSON.stringify(projectKeys)})))`;
}

/** 프로젝트 행의 key: `default` 또는 `workspace:<프로젝트 디렉터리>`. */
export function projectKeySql(): SQL<string> {
  return sql<string>`CASE WHEN ${projects.projectKind} = 'default' THEN 'default'
    ELSE 'workspace:' || ${projects.workspaceDir} END`;
}

function requiredWorkspacePredicate(required: boolean | undefined): SQL | undefined {
  return required ? isNotNull(sessions.workspaceDir) : undefined;
}

function listParentPredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  if (!('parentSessionId' in options) || options.parentSessionId === undefined) return undefined;
  return options.parentSessionId === null
    ? isNull(sessions.parentSessionId)
    : eq(sessions.parentSessionId, options.parentSessionId);
}

function listOriginPredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  if (!('originCronId' in options) || options.originCronId === undefined) return undefined;
  if (options.originCronId === null) return isNull(sessions.originCronId);
  return options.originCronId ? eq(sessions.originCronId, options.originCronId) : undefined;
}

function archivedPredicate(archived: boolean | undefined): SQL | undefined {
  return archived === undefined ? undefined : eq(sessions.archived, archived ? 1 : 0);
}

function listTypePredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  return options.sessionType ? eq(sessions.sessionType, options.sessionType) : undefined;
}

function listVisibilityPredicate(
  options: SessionListOptions | SessionCountOptions,
): SQL | undefined {
  return options.includeHidden === false ? ne(sessions.visibility, 'hidden') : undefined;
}

function includedKindsPredicate(kinds: SessionListOptions['includeSessionKinds']): SQL | undefined {
  return kinds?.length ? inArray(sessions.sessionKind, [...kinds]) : undefined;
}

function excludedKindsPredicate(kinds: SessionListOptions['excludeSessionKinds']): SQL | undefined {
  return kinds?.length ? notInArray(sessions.sessionKind, [...kinds]) : undefined;
}

function listSearchPredicate(options: SessionListOptions | SessionCountOptions): SQL | undefined {
  const search = 'search' in options ? options.search?.trim().toLocaleLowerCase() : undefined;
  return search ? sessionSubstringPredicate(search) : undefined;
}

function startsWithPredicate(prefix: string | undefined): SQL | undefined {
  return prefix ? sql`substr(${sessions.purpose}, 1, ${prefix.length}) = ${prefix}` : undefined;
}

function notStartsWithPredicate(prefix: string | undefined): SQL | undefined {
  return prefix
    ? or(
        isNull(sessions.purpose),
        sql`substr(${sessions.purpose}, 1, ${prefix.length}) <> ${prefix}`,
      )
    : undefined;
}

function sessionSubstringPredicate(search: string): SQL {
  const value = `%${search}%`;
  return sql`(
    lower(${sessions.sessionId}) LIKE ${value}
    OR lower(coalesce(${sessions.agentName}, '')) LIKE ${value}
    OR lower(coalesce(${sessions.title}, '')) LIKE ${value}
    OR lower(coalesce(${sessions.workspaceDir}, '')) LIKE ${value}
    OR lower(coalesce(${sessions.purpose}, '')) LIKE ${value}
    OR lower(coalesce(${sessions.status}, '')) LIKE ${value}
    OR lower(coalesce(${sessions.sessionType}, '')) LIKE ${value}
  )`;
}
