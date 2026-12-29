/**
 * `SessionSystemPort`의 프로덕션 구현(§5.3).
 *
 * `SessionMemorySourceAdapter`를 SessionSystem 저장소와 canonical history에 연결한다.
 *
 * 이 파일은 §2.3.1의 후보 자격과 §2.4의 기록 투영을 담당하며 영속 상태를 쓰지 않는다.
 *
 * 알려진 비용(§14의 L-13): SessionSystem은 「revision만 읽는」 가벼운 인터페이스를 노출하지 않아,
 * `SessionCanonicalHistorySnapshot.revision`은 `history.read()`로 전체 History를 불러와야만
 * 얻을 수 있다. 그래서 `listCaptureCandidates`는 먼저 세션 메타데이터(최상위 대화, conversation, 표시됨,
 * 종료됐거나 유휴 기준 충족)로 거른 뒤, 통과한 세션만 History를 읽어 revision을 얻는다. 매 회차마다 모든
 * 최상위 대화의 History를 읽지 않기 위해서다.
 */
import type {
  MemoryHistorySnapshotV1,
  SessionCaptureCandidate,
  SessionMemoryContextResult,
} from '../contracts.js';
import type {
  ProjectRepository,
  SessionSystemCanonicalHistoryProvider,
  SessionRecord,
  SessionRepository,
} from '../../session-system/index.js';
import { prepareCaptureHistory, truncateToTokenBudget } from './capture-history.js';
import type { SessionSystemPort } from './session-source.js';

type SessionRecordLike = SessionRecord;

type CanonicalHistoryLike = Awaited<ReturnType<SessionSystemCanonicalHistoryProvider['read']>>;

export interface ProductionSessionSystemPortDeps {
  readonly sessions: Pick<SessionRepository, 'get' | 'listPage'>;
  readonly projects: Pick<ProjectRepository, 'getSessionProjectId' | 'getById'>;
  readonly history: Pick<SessionSystemCanonicalHistoryProvider, 'read'>;
  readonly nowMs: () => number;
  /**
   * A development System Prompt override turned memory off for this Session's
   * next Turn: recall reads as off, exactly like the Session's own recall switch.
   */
  readonly memoryRecallOff?: (session: SessionRecordLike) => Promise<boolean>;
}

export function createProductionSessionSystemPort(
  deps: ProductionSessionSystemPortDeps,
): SessionSystemPort {
  async function readSnapshot(
    sessionId: string,
    maxInputTokens: number,
  ): Promise<
    | { readonly status: 'found'; readonly snapshot: MemoryHistorySnapshotV1 }
    | { readonly status: 'not-found' | 'invalid' | 'ineligible' }
  > {
    const session = await deps.sessions.get(sessionId);
    if (!session) return { status: 'not-found' };

    let source: CanonicalHistoryLike;
    try {
      source = await deps.history.read(sessionId);
    } catch (error: unknown) {
      return isMissingHistory(error) ? { status: 'not-found' } : { status: 'invalid' };
    }

    const prepared = prepareCaptureHistory(source);
    if (prepared.status !== 'found') return prepared;

    return {
      status: 'found',
      snapshot: {
        sessionId,
        sessionCreatedAtMs: session.createdAtMs,
        sourceRevision: source.revision,
        sourceUpdatedAtMs: session.updatedAtMs,
        events: truncateToTokenBudget(prepared.events, maxInputTokens),
      },
    };
  }

  return {
    async getSessionContext(sessionId: string): Promise<SessionMemoryContextResult> {
      const session = await deps.sessions.get(sessionId);
      if (!session) return { status: 'not-found' };
      const projectId = await deps.projects.getSessionProjectId(sessionId);
      const project = projectId === undefined ? undefined : await deps.projects.getById(projectId);
      const agentName = session.agentName.trim();
      const memoryPolicy = await effectiveMemoryPolicy(session, deps.memoryRecallOff);
      return {
        status: 'found',
        sessionId,
        // 신원 누락은 표기에만 영향을 주며 범위는 항상 전역이다(§2.2).
        canonicalAgentName: agentName.length > 0 ? agentName : undefined,
        projectName: projectDisplayName(project),
        workspaceDir: session.workspaceDir || undefined,
        createdAtMs: session.createdAtMs,
        updatedAtMs: session.updatedAtMs,
        rootConversation: isUserConversation(session),
        ...(memoryPolicy ? { memoryPolicy } : {}),
      };
    },

    getSessionHistory(input) {
      return readSnapshot(input.sessionId, input.maxInputTokens);
    },

    async getCurrentRevision(sessionId: string): Promise<string | 'not-found'> {
      try {
        const source = await deps.history.read(sessionId);
        return source.revision;
      } catch {
        return 'not-found';
      }
    },

    async listCaptureCandidates(input) {
      const page = await deps.sessions.listPage({
        order: 'oldest-updated',
        parentSessionId: null,
        archived: false,
        includeHidden: false,
        includeSessionKinds: ['conversation'],
        limit: input.limit,
        ...(input.cursor ? { cursor: input.cursor } : {}),
      });

      const now = deps.nowMs();
      const excluded = new Set(input.excludeSessionIds);
      const maxAgeMs = input.maxAgeDays * 86_400_000;
      const eligible = page.sessions.filter(
        (session) =>
          isCaptureSource(session) &&
          // 후보는 트리거 Turn의 시작 시각보다 이전이어야 하고, 트리거 세션 자신이 아니어야 한다(§2.3).
          session.createdAtMs < input.createdBeforeMs &&
          !excluded.has(session.sessionId) &&
          // 나이 창: updatedAtMs가 창을 벗어난 세션은 후보 자격을 잃는다(§2.3).
          now - session.updatedAtMs <= maxAgeMs &&
          // idle/error 같은 상태는 턴과 턴 사이를 뜻할 뿐이고 사용자는 언제든 이어갈 수 있다. 일괄적으로 마지막 갱신 이후 경과 시간으로 판정한다(§5.10).
          now - session.updatedAtMs >= input.idleForMs,
      );

      const candidates: SessionCaptureCandidate[] = [];
      for (const session of eligible) {
        // 메타데이터 필터를 통과한 세션에만 History 읽기를 한 번 지불해 sourceRevision을 얻는다.
        let source: CanonicalHistoryLike;
        try {
          source = await deps.history.read(session.sessionId);
        } catch {
          continue;
        }
        if (prepareCaptureHistory(source).status === 'ineligible') continue;
        candidates.push({
          sessionId: session.sessionId,
          createdAtMs: session.createdAtMs,
          updatedAtMs: session.updatedAtMs,
          sourceRevision: source.revision,
        });
      }

      return {
        candidates,
        ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
      };
    },
  };
}

/**
 * 세션 자체의 기억 정책. 개발판의 System Prompt 재정의가 기억을 끄면 회상을 꺼진 것으로 본다(쓰기는 그대로).
 * 재정의 읽기에 실패하면 세션의 원래 값을 그대로 쓰며 Turn에 영향을 주지 않는다.
 */
async function effectiveMemoryPolicy(
  session: SessionRecordLike,
  memoryRecallOff: ProductionSessionSystemPortDeps['memoryRecallOff'],
): Promise<SessionRecordLike['memoryPolicy']> {
  let off = false;
  try {
    off = (await memoryRecallOff?.(session)) === true;
  } catch {
    off = false;
  }
  if (!off) return session.memoryPolicy;
  return {
    recallLocked: false,
    ...session.memoryPolicy,
    writeEnabled: session.memoryPolicy?.writeEnabled !== false,
    recallEnabled: false,
  };
}

/**
 * §2.3.1 사용자 대화 신원. 깨우기, 회상, 노트에 사용한다.
 *
 * 승격되지 않은 SideChat은 hidden으로 저장되지만 여전히 사용자가 직접 대화하는 세션이다. 제외하면 SideChat에 기억 도구가 없어지는데,
 * 메인 세션에서 복사해 온 기록에는 그 도구들의 호출이 남아 있다.
 */
function isUserConversation(session: SessionRecordLike): boolean {
  return (
    // root는 과거 세션 호환용일 뿐이다. 새로 만드는 사용자 계획은 branch를 사용한다.
    (session.sessionType === 'branch' || session.sessionType === 'root') &&
    !session.parentSessionId &&
    session.sessionKind === 'conversation' &&
    (session.visibility !== 'hidden' || session.sideChatOrigin !== undefined) &&
    !session.archived &&
    !session.originCronId
  );
}

/**
 * §2.3.1 추출 후보: 승격되지 않은 SideChat은 메인 세션의 고정 사본과 임시 논의로 이루어지므로 기억 출처로 삼지 않는다.
 * 표시 상태로 승격되면 일반 최상위 대화로 처리한다.
 */
function isCaptureSource(session: SessionRecordLike): boolean {
  return isUserConversation(session) && session.visibility !== 'hidden';
}

/** 프로젝트 표기 이름: workspace 프로젝트는 디렉터리 basename을 쓰고, default 프로젝트는 표기하지 않는다(§2.2). */
function projectDisplayName(
  project: { readonly projectKind: string; readonly workspaceDir: string | null } | undefined,
): string | undefined {
  if (!project || project.projectKind !== 'workspace' || !project.workspaceDir) return undefined;
  const normalized = project.workspaceDir.replace(/[\\/]+$/u, '');
  const base = normalized.split(/[\\/]/u).pop();
  return base && base.length > 0 ? base : undefined;
}

function isMissingHistory(error: unknown): boolean {
  return error instanceof Error && /session not found|history.*not found/iu.test(error.message);
}
