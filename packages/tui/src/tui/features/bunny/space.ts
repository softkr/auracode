import { GLYPH } from '../../theme/glyphs.js';
import type {
  TuiBunnyAssignment,
  TuiBunnyAssignmentState,
  TuiBunnyPort,
  TuiBunnySpace,
  TuiBunnyViewState,
} from '../../../runtime/port.js';
import type { TuiCommandContribution } from '../../commands/catalog.js';

const ASSIGNMENT_DIGEST_LIMIT = 8;
/** The argument that returns Bunny to "no space selected" instead of naming one. */
const CLEAR_ARGUMENT = 'clear';

const ASSIGNMENT_STATE_LABELS: Readonly<Record<TuiBunnyAssignmentState, string>> = {
  queued: '대기 중',
  running: '진행 중',
  waiting_approval: '승인 대기',
  waiting_answer: '답변 대기',
  completed: '종료됨, 검증 대기',
  failed: '오류',
  stopped: '중지됨',
  review_failed: '검증 오류',
};

type AppendLocalLine = (content: string, kind?: 'final-summary' | 'warning' | 'error') => void;

export interface TuiBunnySpaceFlowOptions {
  readonly runtime: TuiBunnyPort;
  readonly append: AppendLocalLine;
}

/**
 * TUI-side Bunny surface: keeps the selected space, reports it to Runtime on
 * each user submission, and prints open assignments after a Bunny Turn.
 */
export class TuiBunnySpaceFlow {
  private selected: TuiBunnyViewState = { panelOpen: false };
  private lastDigestTurnId: string | undefined;

  constructor(private readonly options: TuiBunnySpaceFlowOptions) {}

  /** Re-reports the TUI's selected space so the next Bunny Turn sees it. */
  reportSelectedSpace(): void {
    void this.options.runtime.reportBunnyViewState(this.selected).catch(() => undefined);
  }

  async execute(args: string): Promise<void> {
    const query = args.trim();
    try {
      if (!query) await this.showCurrent();
      else if (query.toLocaleLowerCase() === CLEAR_ARGUMENT) await this.select(undefined);
      else await this.selectByQuery(query);
    } catch (error) {
      this.options.append(`업무 작업에 실패했습니다: ${errorMessage(error)}`, 'error');
    }
  }

  /** Appends the open-assignment digest once per settled Bunny Turn. */
  onTurnSettled(settled: { readonly turnId: string } | undefined, isBunnySession: boolean): void {
    if (!settled || !isBunnySession || settled.turnId === this.lastDigestTurnId) return;
    this.lastDigestTurnId = settled.turnId;
    void this.appendAssignmentDigest().catch(() => undefined);
  }

  private async appendAssignmentDigest(): Promise<void> {
    const [assignments, spaces] = await Promise.all([
      this.options.runtime.listBunnyOpenAssignments(ASSIGNMENT_DIGEST_LIMIT + 1),
      this.options.runtime.listBunnySpaces().catch(() => [] as readonly TuiBunnySpace[]),
    ]);
    const lines = formatBunnyAssignmentDigest(assignments, spaces);
    if (lines.length > 0) this.options.append(lines.join('\n'));
  }

  private async showCurrent(): Promise<void> {
    const [view, spaces] = await Promise.all([
      this.options.runtime.getBunnyViewState(),
      this.options.runtime.listBunnySpaces(),
    ]);
    const currentId = view?.panelOpen ? view.spaceId : undefined;
    const current = currentId
      ? `현재 업무: ${spaceLabel(currentId, spaces)}(${currentId})`
      : '현재 업무: 선택 안 함';
    const rows = spaces.map(
      (space) => `${space.id === currentId ? GLYPH.on : '·'} ${space.name}  ${space.id}`,
    );
    this.options.append(
      [current, '', '업무:', ...(rows.length > 0 ? rows : ['(없음)']), '', USAGE].join('\n'),
    );
  }

  private async selectByQuery(query: string): Promise<void> {
    const spaces = await this.options.runtime.listBunnySpaces();
    const space = resolveBunnySpace(spaces, query);
    if (!space) {
      this.options.append(`업무 「${query}」을(를) 찾을 수 없습니다. /space를 입력해 업무를 확인하세요.`, 'warning');
      return;
    }
    await this.select(space);
  }

  private async select(space: TuiBunnySpace | undefined): Promise<void> {
    this.selected = space ? { panelOpen: true, spaceId: space.id } : { panelOpen: false };
    await this.options.runtime.reportBunnyViewState(this.selected);
    this.options.append(space ? `업무를 전환했습니다: ${space.name}(${space.id})` : '업무 지정을 해제했습니다.');
  }
}

/** Narrows the composed Runtime to the Bunny port; undefined when Runtime lacks it. */
export function resolveTuiBunnyPort(runtime: Partial<TuiBunnyPort>): TuiBunnyPort | undefined {
  const {
    getBunnyViewState,
    reportBunnyViewState,
    listBunnySpaces,
    listBunnyOpenAssignments,
    listBunnyArtifacts,
  } = runtime;
  if (
    !getBunnyViewState ||
    !reportBunnyViewState ||
    !listBunnySpaces ||
    !listBunnyOpenAssignments ||
    !listBunnyArtifacts
  )
    return undefined;
  return {
    getBunnyViewState: () => getBunnyViewState.call(runtime),
    reportBunnyViewState: (input) => reportBunnyViewState.call(runtime, input),
    listBunnySpaces: () => listBunnySpaces.call(runtime),
    listBunnyArtifacts: (query) => listBunnyArtifacts.call(runtime, query),
    listBunnyOpenAssignments: (limit) => listBunnyOpenAssignments.call(runtime, limit),
  };
}

const USAGE = '사용법: /space <이름 또는 id> 업무 전환, /space clear 지정 해제.';

/** Exact id wins over exact name, so a space named like another's id stays addressable. */
export function resolveBunnySpace(
  spaces: readonly TuiBunnySpace[],
  query: string,
): TuiBunnySpace | undefined {
  return spaces.find((space) => space.id === query) ?? spaces.find((space) => space.name === query);
}

export function formatBunnyAssignmentDigest(
  assignments: readonly TuiBunnyAssignment[],
  spaces: readonly TuiBunnySpace[],
): string[] {
  const lines = assignments
    .slice(0, ASSIGNMENT_DIGEST_LIMIT)
    .map(
      (item) =>
        `[${ASSIGNMENT_STATE_LABELS[item.state]}] ${item.title}${item.spaceId ? ` · ${spaceLabel(item.spaceId, spaces)}` : ''}`,
    );
  const hidden = assignments.length - lines.length;
  return hidden > 0 ? [...lines, `… 끝나지 않은 작업이 더 있음`] : lines;
}

export function createTuiBunnySpaceCommand(flow: TuiBunnySpaceFlow): TuiCommandContribution {
  return {
    id: 'bunny/command/space',
    source: {
      name: 'space',
      description: 'Show or switch the Bunny item for the next messages',
      category: 'Session',
      argumentHint: '[name | id | clear]',
    },
    execute: async ({ args }) => {
      await flow.execute(args);
    },
  };
}

function spaceLabel(spaceId: string, spaces: readonly TuiBunnySpace[]): string {
  return spaces.find((item) => item.id === spaceId)?.name ?? spaceId;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
