/**
 * One report's review plan: its tier (S2), the runtime's own checks (S3) and what is left for
 * judgement. It only informs Bunny's review: nothing here refuses or holds a conclusion.
 */
import { escapeAssignmentData as safe } from '../../coordinator-text/index.js';
import {
  failedCheck,
  parseCriterion,
  runDoneChecks,
  type DoneCheckResult,
  type ReadDeliverable,
  type SizeDeliverable,
} from './done-checks.js';
import { HEAVY_TIER_BYTES, reviewTier, type ReviewTier } from './review-tier.js';

export interface ReviewPlan {
  readonly tier: ReviewTier;
  /** This round's deliveries. */
  readonly files: readonly string[];
  readonly totalBytes: number;
  readonly checks: readonly DoneCheckResult[];
  /** Criteria left for judgement: those without a machine check, and those whose check could not run. */
  readonly judgment: readonly string[];
}

/**
 * `files` are this round's deliveries: they set the tier. Checks look for their file among
 * `delivered`, every round's deliveries, since a criterion may name a file an earlier round
 * delivered and this one left alone.
 */
export async function buildReviewPlan(input: {
  readonly criteria: readonly string[];
  readonly files: readonly string[];
  readonly delivered?: readonly string[];
  readonly read: ReadDeliverable;
  /** File sizes without reading them; without it a file's size is the length of its text. */
  readonly size?: SizeDeliverable;
}): Promise<ReviewPlan> {
  const files = [...new Set(input.files)];
  const delivered = [...new Set([...files, ...(input.delivered ?? [])])];
  const read = input.read;
  const size: SizeDeliverable =
    input.size ??
    (async (path) => {
      const content = await read(path);
      return typeof content === 'string' ? Buffer.byteLength(content, 'utf8') : content?.bytes;
    });
  let totalBytes = 0;
  for (const path of files) totalBytes += (await size(path)) ?? 0;
  const checks = await runDoneChecks(input.criteria, delivered, read);
  const judgment = [
    ...input.criteria
      .map(parseCriterion)
      .filter((item) => !item.check)
      .map((item) => item.text),
    // A check that could not run leaves its criterion to be judged by reading.
    ...checks.filter((check) => check.unchecked).map((check) => check.criterion),
  ];
  return {
    tier: reviewTier({ fileCount: files.length, totalBytes, judgmentCriteria: judgment.length }),
    files,
    totalBytes,
    checks,
    judgment,
  };
}

/** How a rework is sent, stated as a fact: Bunny's assignment tools may only exist inside run_code. */
const REWORK_CALL =
  'How to send rework: call assignment_send with reason set to rework (inside run_code when the assignment tools can only be called there).';

/**
 * The machine results, stated as facts: passed criteria on one line, marked as already checked so
 * they are not judged again; each check that could not run, with why; each failed criterion with
 * its detail, then how a rework is called.
 */
function checkLines(checks: readonly DoneCheckResult[]): string[] {
  const lines: string[] = [];
  const passed = checks.filter((check) => check.passed).map((check) => safe(check.criterion));
  if (passed.length) lines.push(`- [machine check passed; already verified by the runtime, no need to judge again] ${passed.join('; ')}`);
  for (const check of checks.filter((item) => item.unchecked))
    lines.push(`- [machine check not run; you must judge] ${safe(check.criterion)}: ${safe(check.detail)}`);
  const failed = checks.filter(failedCheck);
  for (const check of failed)
    lines.push(`- [machine check failed] ${safe(check.criterion)}: ${safe(check.detail)}`);
  if (failed.length) lines.push(REWORK_CALL);
  return lines;
}

/** What a review of this tier reads, stated as a fact about the delivery's size. */
function scopeLine(plan: ReviewPlan): string {
  return plan.tier === 'heavy'
    ? `Verification scope: the delivery totals at least ${HEAVY_TIER_BYTES / 1000} KB, so read the files the machine checks concern first; the rest may be read selectively, guided by the criteria.`
    : 'Verification scope: the delivery is small, so every delivered file is in scope.';
}

/**
 * The `<review-checks>` block appended to a report. A light review gets the scope and the machine
 * results only; a standard or heavy one also lists each criterion left for judgement, to be
 * compared against the files one by one. A criterion a machine check passed is never listed for
 * judgement.
 */
export function renderReviewChecks(plan: ReviewPlan): string {
  const lines = [
    `<review-checks tier="${plan.tier}">`,
    `Verification tier: ${plan.tier} (delivered files: ${plan.files.length}, ${plan.totalBytes} bytes; decided by the runtime)`,
  ];
  if (plan.files.length) lines.push(scopeLine(plan));
  lines.push(...checkLines(plan.checks));
  if (plan.tier !== 'light' && plan.judgment.length) {
    lines.push('Criteria you must judge (compare each with the file contents and state the basis):');
    for (const text of plan.judgment) lines.push(`- ${safe(text)}`);
  }
  lines.push('</review-checks>');
  return lines.join('\n');
}
