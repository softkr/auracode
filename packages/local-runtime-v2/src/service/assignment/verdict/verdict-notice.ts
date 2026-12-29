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
    `Verdict: ${safe(verdict.outcome)} (goal status: ${safe(goalStatusOf(verdict))})`,
  ];
  if (verdict.parseFailed)
    out.push('This verification output is not a structured verdict, so it was recorded as partial. Read the task result yourself and judge again.');
  if (verdict.summary) out.push(`Verification summary: ${safe(verdict.summary)}`);
  if (verdict.evidence.length) {
    out.push('Evidence the verification cited:');
    for (const item of verdict.evidence)
      out.push(
        `- [${safe(item.kind)}] ${safe(item.ref)}${item.detail ? ` — ${safe(item.detail)}` : ''}`,
      );
  }
  out.push(
    `This notice does not mean you have read the verdict. First call ${VERDICT_CLAIM_TOOL} (session_id=${safe(sessionId)}) to read it into this Turn.`,
    'Decide after reading it: if you agree, close the task with assignment_summary; if not, send rework with assignment_send.',
    'Only your own conclusion closes the task; this verdict does not close it by itself. If you have not claimed it, assignment_summary refuses your call.',
    '</verdict-notice>',
  );
  return out.join('\n');
}
