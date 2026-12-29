import type { PiBeforeToolCallHook } from '@mavis/agent-core/pi-turn-runner';

import type { ReviewTurnState } from './turn-state.js';

// Bash retains ordinary permission checks; Review adds no argument policy.
const REVIEW_ALLOWED_TOOLS = new Set(['read', 'grep', 'glob', 'skill', 'bash']);
// In a PTC-mode Session the allowed tools are run_code children. The trusted
// run_code is only the program; each child reaches this guard on its own name
// and source, so the allowlist above still decides every call it makes.
const REVIEW_PTC_PROGRAM_TOOL = 'run_code';
// Native controls enforce session ownership in the task service. Review must
// retain them when an allowed Bash call runs in the background.
const REVIEW_TASK_CONTROLS = new Set(['task_query', 'task_output', 'task_stop']);

export function createReviewToolGuard(state: ReviewTurnState): {
  beforeToolCall: PiBeforeToolCallHook;
} {
  return {
    beforeToolCall(toolContext) {
      if (!state.isReviewActivated()) return undefined;

      const toolName = toolContext.toolCall.name;
      if (toolName === 'code_review') {
        return {
          block: true,
          reason: buildRepeatedCodeReviewReason(state.prepared),
        };
      }
      if (toolName === 'skill' && readSkillName(toolContext.args) === 'code-review') {
        return {
          block: true,
          reason: buildRepeatedCodeReviewSkillReason(state.prepared),
        };
      }
      if (isReviewAllowedTool(toolName, readToolSource(toolContext.toolCall))) return undefined;

      return {
        block: true,
        reason: `Code Review tool policy denied "${toolName}".`,
      };
    },
  };
}

function isReviewAllowedTool(toolName: string, source: unknown): boolean {
  if (source === 'builtin' && toolName === REVIEW_PTC_PROGRAM_TOOL) return true;
  if (source !== 'configured' && REVIEW_ALLOWED_TOOLS.has(toolName)) return true;
  return (source === undefined || source === 'builtin') && REVIEW_TASK_CONTROLS.has(toolName);
}

function readSkillName(input: unknown): string | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const name = (input as { name?: unknown }).name;
  return typeof name === 'string' ? name.trim().toLowerCase() : undefined;
}

function buildRepeatedCodeReviewSkillReason(prepared: ReviewTurnState['prepared']): string {
  if (prepared?.responseLanguage === 'ko') {
    return '현재 구조화된 Review가 이미 활성화되어 있습니다. code-review Skill을 다시 읽지 말고, 허용된 읽기 전용 도구로 리뷰를 계속하세요.';
  }
  return 'Structured Review is already active. Do not load the code-review Skill; continue with the allowed read-only tools.';
}

function buildRepeatedCodeReviewReason(prepared: ReviewTurnState['prepared']): string {
  const isSlash = prepared?.trigger === 'slash';
  if (prepared?.responseLanguage === 'ko') {
    return isSlash
      ? '현재 Review는 Slash 요청으로 이미 활성화되어 있어 code_review를 다시 호출할 수 없습니다. 허용된 읽기 전용 도구로 현재 변경 사항을 바로 검사하고 Review 결과를 반환하세요.'
      : '현재 Turn의 Review가 이미 활성화되어 있어 code_review를 다시 호출할 수 없습니다. 허용된 읽기 전용 도구로 검사를 계속하고 Review 결과를 반환하세요.';
  }
  return isSlash
    ? 'Code Review is already active for this Slash request. Do not call code_review again. Inspect the current changes with the allowed read-only tools and return the Review result directly.'
    : 'Code Review is already active for this turn. Do not call code_review again. Continue with the allowed read-only tools and return the Review result directly.';
}

function readToolSource(toolCall: unknown): unknown {
  if (!toolCall || typeof toolCall !== 'object') return undefined;
  return (toolCall as { source?: unknown }).source;
}
