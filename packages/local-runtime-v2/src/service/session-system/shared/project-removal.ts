import { and, eq, ne, sql } from 'drizzle-orm';
import type { AppDb } from '../../../infra/db/client.js';
import { projects } from '../../../infra/db/schema/projects.js';
import { sessions } from '../../../infra/db/schema/sessions.js';
import { listedFirstValues } from './project-list-position.js';

// The boundary IDs distinguish old and new sessions created in the same millisecond.
export function recordProjectRemoval(
  db: AppDb,
  project: Pick<typeof projects.$inferSelect, 'projectId'>,
  atMs: number,
  newlyCreatedSessionId?: string,
): void {
  const boundaryIds = db
    .select({ id: sessions.sessionId })
    .from(sessions)
    .where(
      and(
        eq(sessions.projectId, project.projectId),
        eq(sessions.createdAtMs, atMs),
        newlyCreatedSessionId ? ne(sessions.sessionId, newlyCreatedSessionId) : undefined,
      ),
    )
    .all()
    .map((row) => row.id);
  db.update(projects)
    .set({
      extraDataJson: sql`json_set(${projects.extraDataJson}, '$.sidebarRemoval', json(${JSON.stringify({ atMs, boundaryIds })}))`,
    })
    .where(eq(projects.projectId, project.projectId))
    .run();
}

/**
 * Brings one task that predates the latest removal back into the sidebar, for
 * example when the user unpins it. Other old tasks stay removed, and the
 * project becomes visible again only when that task is itself listable.
 * A later removal rewrites `sidebarRemoval` and drops these exceptions.
 * Returns whether the task was hidden by a removal.
 */
export function restoreSessionAfterProjectRemoval(
  db: AppDb,
  sessionId: string,
  nowMs: number,
  isListable: () => boolean,
): boolean {
  const row = db
    .select({
      projectId: projects.projectId,
      hidden: projects.hidden,
      updatedAtMs: projects.updatedAtMs,
      extraDataJson: projects.extraDataJson,
      afterRemoval: sql<number>`${sessionAfterProjectRemoval()}`,
    })
    .from(sessions)
    .innerJoin(projects, eq(projects.projectId, sessions.projectId))
    .where(eq(sessions.sessionId, sessionId))
    .get();
  if (!row || (row.hidden === 0 && row.afterRemoval)) return false;
  // Older removals predate the boundary field; keep the rest of that project removed.
  if (!readSidebarRemoval(row.extraDataJson)) recordProjectRemoval(db, row, row.updatedAtMs);
  db.update(projects)
    .set({
      extraDataJson: sql`json_set(${projects.extraDataJson}, '$.sidebarRemoval.restoredIds',
        json(${JSON.stringify(restoredIdsWith(db, row.projectId, sessionId))}))`,
    })
    .where(eq(projects.projectId, row.projectId))
    .run();
  if (row.hidden !== 0 && isListable()) {
    // The removed project comes back with this task and is listed first.
    db.update(projects)
      .set({ ...listedFirstValues(db, nowMs, { unhide: true }), updatedAtMs: nowMs })
      .where(eq(projects.projectId, row.projectId))
      .run();
  }
  return true;
}

function readSidebarRemoval(extraDataJson: string): { restoredIds?: unknown } | undefined {
  try {
    const removal = (JSON.parse(extraDataJson) as { sidebarRemoval?: unknown }).sidebarRemoval;
    return removal && typeof removal === 'object' ? removal : undefined;
  } catch {
    return undefined;
  }
}

function restoredIdsWith(db: AppDb, projectId: number, sessionId: string): string[] {
  const extra = db
    .select({ extraDataJson: projects.extraDataJson })
    .from(projects)
    .where(eq(projects.projectId, projectId))
    .get()?.extraDataJson;
  const current = readSidebarRemoval(extra ?? '{}')?.restoredIds;
  const ids = Array.isArray(current)
    ? current.filter((id): id is string => typeof id === 'string')
    : [];
  return ids.includes(sessionId) ? ids : [...ids, sessionId];
}

export function sessionAfterProjectRemoval() {
  return sql`(json_extract(${projects.extraDataJson}, '$.sidebarRemoval.atMs') IS NULL
    OR ${sessions.createdAtMs} > json_extract(${projects.extraDataJson}, '$.sidebarRemoval.atMs')
    OR (${sessions.createdAtMs} = json_extract(${projects.extraDataJson}, '$.sidebarRemoval.atMs')
      AND ${sessions.sessionId} NOT IN (
        SELECT value FROM json_each(${projects.extraDataJson}, '$.sidebarRemoval.boundaryIds')
      ))
    OR ${sessions.sessionId} IN (
      SELECT value FROM json_each(${projects.extraDataJson}, '$.sidebarRemoval.restoredIds')
    ))`;
}

export function sessionNotRemovedFromProject() {
  return sql`NOT EXISTS (SELECT 1 FROM ${projects}
    WHERE ${projects.projectId} = ${sessions.projectId} AND NOT ${sessionAfterProjectRemoval()})`;
}

/**
 * Session이 사이드바에 보이는 조건: 속한 프로젝트가 숨겨지지 않았고(사이드바 「프로젝트 제거」), Session도 마지막 제거 시점보다 이르지 않다.
 * 사이드바 `eligible`의 프로젝트 조건과 같다. 제거한 뒤 같은 프로젝트에서 새 작업을 만들면 숨김이 풀리지만, 더 이른 작업은 여전히 제외되며
 * 고정 해제 때 복원된 작업(`sidebarRemoval.restoredIds`)만 예외다.
 */
export function sessionInVisibleProject() {
  return sql`NOT EXISTS (SELECT 1 FROM ${projects}
    WHERE ${projects.projectId} = ${sessions.projectId}
      AND (${projects.hidden} <> 0 OR NOT ${sessionAfterProjectRemoval()}))`;
}
