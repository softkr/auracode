import { escapeAssignmentData } from '../../coordinator-text/index.js';
import { goalStatusOf, type AssignmentVerdict } from '../../session-system/index.js';
import { VERDICT_CLAIM_TOOL } from './verdict-gate.js';

/**
 * One stored verdict as the assigner's wake Turn reads it: what the review concluded,
 * what it cited, and that concluding the task still takes an explicit conclusion.
 */
export function renderVerdictNotice(input: {
  readonly sessionId: string;
  readonly verdict: AssignmentVerdict;
}): string {
  const { sessionId, verdict } = input;
  const safe = escapeAssignmentData;
  const head = `<verdict-notice task="${safe(sessionId)}" revision="${String(verdict.revision)}" source="${safe(verdict.source)}">`;
  const out: string[] = [
    head,
    `검증 결론: ${safe(verdict.outcome)}(목표 상태: ${safe(goalStatusOf(verdict))})`,
  ];
  if (verdict.parseFailed)
    out.push('이 검증 출력은 구조화된 결론이 아니어서 partial로 기록했습니다. 작업 결과를 직접 읽고 다시 판단하세요.');
  if (verdict.summary) out.push(`검증 요약: ${safe(verdict.summary)}`);
  if (verdict.evidence.length) {
    out.push('검증이 인용한 증거:');
    for (const item of verdict.evidence)
      out.push(
        `- [${safe(item.kind)}] ${safe(item.ref)}${item.detail ? ` — ${safe(item.detail)}` : ''}`,
      );
  }
  out.push(
    `이 알림이 왔다고 해서 당신이 결론을 읽은 것은 아닙니다. 먼저 ${VERDICT_CLAIM_TOOL}(session_id=${safe(sessionId)})로 이 결론을 이번 턴에 읽어 들이세요.`,
    '읽은 뒤에 결정하세요. 동의하면 assignment_summary로 종결하고, 동의하지 않으면 assignment_send로 재작업을 보내세요.',
    '종결은 여전히 당신의 결론만 인정하며, 이 verdict 자체로는 종결되지 않습니다. 읽어 들인 적이 없으면 assignment_summary가 당신의 요청을 거부합니다.',
    '</verdict-notice>',
  );
  return out.join('\n');
}
