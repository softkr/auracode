import type {
  AgentExtension,
  TurnAssemblyCtx,
  TurnEndHandler,
  TurnStartHandler,
} from '@mavis/agent-runtime';
import { BUNNY_AGENT_NAME } from './contracts.js';
import { isBunnyRoundCountedCall } from './round-budget.js';

/**
 * Bunny's dispatch check on the first lookup of a user's Turn.
 *
 * The round budget reminds only from the third round on, so a Turn that opens with one or two
 * rounds of its own survey and then dispatches is never told it should have dispatched first.
 * This check looks only at the first counted call of a Turn the user wrote, and refuses it once
 * when it is plainly work the `<dispatch>` section hands to a task:
 * - a survey: several commands or tool calls in one `run_code` or `bash`, scoped by a time
 *   window or a history state (merged MRs, tags, releases, a date) — checking across versions
 *   or periods;
 * - a deliverable: loading a skill whose own name (after any `plugin:` prefix) says it only
 *   makes media — a media kind together with a plain making word (`image-generation`,
 *   `story-video-generator`), or a text-to-speech skill. Any name with a document format
 *   (`pptx`, `pptx-generator`, `docx`, `pdf`, `xlsx`, `lark-slides`) is never refused:
 *   those skills read their format too, and a "summarise this deck" opening must run. A missed
 *   making Turn is cheaper than a refused read.
 * A plain status read (`git status`, one list, one file) and a direct answer never match.
 *
 * The check decides a Turn once, on its first counted call: whatever that call is, every later
 * call of the Turn is admitted, changed or not. The refusal says how to proceed.
 *
 * The round budget asks this check before it counts a top-level call (`refuse`), so a refused
 * call is booked as a refused call there — no round, no dispatch position, one `blockedCalls`
 * — and this extension itself only learns which Turns the user wrote. Anything this check cannot
 * read is admitted.
 */

const RUN_CODE_TOOL = 'run_code';
const BASH_TOOL = 'bash';
const SKILL_TOOL = 'skill';
const DISPATCH_TOOL = 'assignment_create';

const SURVEY_COMMAND = /\b(?:git|glab|gh|lark-cli|curl)\s+[a-z-]/g;
const SURVEY_TOOL_CALL = /\btools\.(?:bash|read|grep|glob|web_fetch|web_search)\s*\(/g;
const SURVEY_TIME_WINDOW =
  /--(?:since|after|until|before)\b|\b(?:since|until|after|before)=|\b(?:updated|merged|created)_(?:after|before)\b|\b20\d{2}-\d{2}-\d{2}\b/;
const SURVEY_HISTORY_STATE =
  /--state[= ]merged\b|--merged\b|state=merged|\bgit tag\b|\btag list\b|\brelease list\b|refs\/tags|--tags\b/;
/** A skill makes a deliverable only when its own name has a media kind and a plain making word. */
const DELIVERABLE_SKILL_KIND = /image|video|music|audio|speech|voice|poster|presentation|sticker/i;
const DELIVERABLE_SKILL_MAKING = /generat|creator|creater|maker/i;
const DELIVERABLE_SKILL_DIRECT = /^(?:tts|text-to-speech)\b/i;
/** Document skills read their format as well as write it, whatever their name says. */
const READABLE_DOCUMENT_FORMAT = /ppt|slide|deck|docx|\bword\b|pdf|xlsx|excel|sheet/i;

/** What the first counted call is, as far as this check can tell. */
type BunnyFirstLookupKind = 'survey' | 'deliverable' | 'none';

/**
 * Classifies one top-level call.
 * @internal Exported only for focused tests.
 */
export function classifyBunnyFirstLookup(toolName: string, args: unknown): BunnyFirstLookupKind {
  if (toolName === SKILL_TOOL) return classifySkill(stringArgument(args, 'name'));
  const scriptKey = SCRIPT_ARGUMENT[toolName];
  const script = scriptKey === undefined ? undefined : stringArgument(args, scriptKey);
  return script !== undefined && isSurveyScript(script) ? 'survey' : 'none';
}

const SCRIPT_ARGUMENT: Readonly<Record<string, string>> = {
  [RUN_CODE_TOOL]: 'code',
  [BASH_TOOL]: 'command',
};

function classifySkill(name: string | undefined): BunnyFirstLookupKind {
  if (name === undefined) return 'none';
  const own = name.slice(name.lastIndexOf(':') + 1);
  if (READABLE_DOCUMENT_FORMAT.test(name)) return 'none';
  const makes =
    DELIVERABLE_SKILL_DIRECT.test(own) ||
    (DELIVERABLE_SKILL_KIND.test(own) && DELIVERABLE_SKILL_MAKING.test(own));
  return makes ? 'deliverable' : 'none';
}

function isSurveyScript(script: string): boolean {
  const several =
    countMatches(script, SURVEY_COMMAND) >= 2 || countMatches(script, SURVEY_TOOL_CALL) >= 2;
  return several && (SURVEY_TIME_WINDOW.test(script) || SURVEY_HISTORY_STATE.test(script));
}

/**
 * The refusal the model reads instead of the call's result.
 * @internal Exported only for focused tests.
 */
export function bunnyFirstLookupRefusal(
  kind: 'survey' | 'deliverable',
  skillName?: string,
): string {
  if (kind === 'deliverable') {
    return [
      `이 호출은 실행되지 않았습니다. 이번 턴의 첫 단계가 산출물을 만드는 skill을 로드하는 것이었습니다${skillName ? `(${skillName})` : ''}.`,
      '<dispatch>에 따라 산출물 제작은 바로 작업을 배정하세요(assignment_create). 사용자의 요구, 제약, 인수 기준을 브리프에 쓰고, 이 skill을 로드해 제작을 끝내는 일은 작업에 맡기세요.',
      '사용자가 이 skill로 무엇을 할 수 있는지만 묻고 실제 제작이 필요하지 않다면 그대로 계속해도 됩니다. 이번 턴에는 이번 한 번만 막고, 이후 호출은 모두 통과시킵니다.',
    ].join('\n');
  }
  return [
    '이 호출은 실행되지 않았습니다. 이번 턴의 첫 단계가 여러 기간이나 과거 상태에 걸친 다중 출처 검증이었습니다(날짜, 병합된 기록, tag 또는 버전으로 찾기).',
    '<dispatch>에 따라 이런 검증은 바로 작업을 배정하세요(assignment_create). 검증할 범위, 출처, 기간과 전달 형식을 브리프에 쓰고, 먼저 직접 살펴보지 마세요.',
    '사용자가 사실 이미 있는 사실 하나만 원하고 한두 번 읽으면 답할 수 있다면 그대로 계속해도 됩니다. 이번 턴에는 이번 한 번만 막고, 이후 호출은 모두 통과시킵니다.',
  ].join('\n');
}

interface TurnState {
  readonly eligible: boolean;
  /** The Turn's first counted call or dispatch has been seen; nothing is checked after it. */
  decided: boolean;
}

/** A refusal the round budget returns in place of running the call. */
interface BunnyFirstLookupRefusal {
  readonly kind: 'survey' | 'deliverable';
  readonly reason: string;
}

export interface BunnyFirstLookupDispatchCheck {
  /** Mounted on Bunny Turns: learns which Turns the user wrote. */
  readonly extension: AgentExtension;
  /**
   * Asked by the round budget before it counts a top-level call; never throws. Returns the
   * refusal for the Turn's first counted call when it is a survey or a deliverable skill.
   */
  refuse(
    ctx: Pick<TurnAssemblyCtx, 'sessionId' | 'turnId' | 'agentName'>,
    call: { readonly name: string; readonly args: unknown },
  ): BunnyFirstLookupRefusal | undefined;
}

export function createBunnyFirstLookupDispatchCheck(): BunnyFirstLookupDispatchCheck {
  const turns = new Map<string, TurnState>();

  const onTurnStart: TurnStartHandler = (event, ctx) => {
    if (ctx.agentName !== BUNNY_AGENT_NAME) return;
    // Only a Turn the user wrote: task reports, schedules, retries and recoveries are left alone.
    turns.set(turnKey(ctx), {
      eligible: event.isOrdinaryInputTurn === true && event.isUserAuthoredInput === true,
      decided: false,
    });
  };

  const onTurnEnd: TurnEndHandler = (_event, ctx) => {
    turns.delete(turnKey(ctx));
  };

  return {
    extension: {
      id: 'bunny-first-lookup-dispatch-check',
      description: "Track Bunny user Turns for the round budget's first-lookup dispatch check.",
      init(pi) {
        pi.on('turn_start', onTurnStart);
        pi.on('turn_end', onTurnEnd);
      },
    },
    refuse(ctx, call) {
      if (ctx.agentName !== BUNNY_AGENT_NAME) return undefined;
      try {
        const state = turns.get(turnKey(ctx));
        if (!state || state.decided) return undefined;
        return checkFirstCall(state, call.name, call.args);
      } catch {
        // A check that cannot read the call never decides whether it runs.
        return undefined;
      }
    },
  };
}

/** Decides the Turn on its first counted call or dispatch; free calls leave it undecided. */
function checkFirstCall(
  state: TurnState,
  name: string,
  args: unknown,
): BunnyFirstLookupRefusal | undefined {
  if (name === DISPATCH_TOOL) {
    state.decided = true;
    return undefined;
  }
  if (name !== RUN_CODE_TOOL && !isBunnyRoundCountedCall(name, args)) return undefined;
  state.decided = true;
  if (!state.eligible) return undefined;
  const kind = classifyBunnyFirstLookup(name, args);
  if (kind === 'none') return undefined;
  return { kind, reason: bunnyFirstLookupRefusal(kind, stringArgument(args, 'name')) };
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

function stringArgument(args: unknown, name: string): string | undefined {
  const value = typeof args === 'object' && args !== null ? Reflect.get(args, name) : undefined;
  return typeof value === 'string' ? value : undefined;
}

function turnKey(ctx: Pick<TurnAssemblyCtx, 'sessionId' | 'turnId'>): string {
  return `${ctx.sessionId}\u0000${ctx.turnId}`;
}
