/**
 * The `<review-target>` block a review task is dispatched with.
 *
 * A review sub-task cannot reach the task it checks: the verifier Agent has no session-reading
 * tools, so nothing it could call would hand it the checked task's own goal, criteria, final
 * reply or delivered files. Bunny therefore writes only what needs its judgement (what the user
 * asked for, what to look at); everything the machine can copy without misquoting it is collected
 * here and injected into the review task's first message.
 *
 * Every value comes from the checked task's own stored state, so a review never sees a
 * hand-copied version of it. The block is written only when a dispatch names `reviewOf`; a
 * dispatch without one renders exactly the first message it renders today.
 */
import { escapeAssignmentData } from '../coordinator-text/index.js';
import { criterionText } from './review-checks/done-checks.js';

/** One message of the current turn's input that the user quoted or selected. */
export interface ReviewSelectionRef {
  /** The referenced message's ID, when the input carried one. */
  readonly messageId?: string;
  /** Its first sentence, so the reviewer can tell the references apart. */
  readonly summary?: string;
  /** The surface the reference came from: `chat-stream`, `annotation`, ... */
  readonly surface?: string;
}

/**
 * Everything the machine reads off the checked task. Absent fields are left out of the block
 * rather than rendered empty, so the reviewer can tell "nothing was recorded" from "it was empty".
 */
export interface ReviewTarget {
  /** The checked task's Session; the reviewer reads its full reply from here. */
  readonly sessionId: string;
  /** The report under review, when the dispatcher knew it; the close gate reconciles on it. */
  readonly reportKey?: string;
  /** The goal as the assigner wrote it when it dispatched the checked task. */
  readonly goal?: string;
  /** The checked task's done-when criteria, verbatim. */
  readonly doneWhen?: readonly string[];
  /** The checked task's final reply, already bounded by the report's own 4k-token rule. */
  readonly finalReply?: readonly string[];
  /**
   * Set when the write review refused the checked round's reply, which is then not handed over.
   * The reviewer is told so in words meant for it: it cannot open the checked task to read it.
   */
  readonly replyWithheld?: true;
  /**
   * The files the checked task delivered in the round under review, each path once. When
   * `deliverables` or `evidence` is set, these are only the ones it left without a role.
   */
  readonly files?: readonly string[];
  /** The files the round declared role="deliverable", in order; set once any file has a role. */
  readonly deliverables?: readonly string[];
  /** The files the round declared role="evidence", in order; set like `deliverables`. */
  readonly evidence?: readonly string[];
  /**
   * The Turn the reply and the files were both read from, when the dispatch named no report.
   * A report key already names its own round, so this is only read for the latest-round path —
   * where nothing else in the block would tell the reviewer which round it is checking.
   */
  readonly roundTurnId?: string;
  /** Messages of the dispatching turn's input the user quoted or selected. */
  readonly userSelectionRefs?: readonly ReviewSelectionRef[];
  /**
   * Set when the dispatch named a report whose own round could not be read. The block then
   * carries that report's identity and nothing that belongs to another round, so a reviewer
   * is never handed the latest round's reply or files labelled as the named report. Also set,
   * with {@link replyWithheld}, when the round's reply was refused: the reviewer lacks it too.
   */
  readonly materialsUnavailable?: true;
}

/** The tag the block is written in; kept beside the readers that parse it back. */
export const REVIEW_TARGET_OPEN = '<review-target>';
export const REVIEW_TARGET_CLOSE = '</review-target>';

const safe = escapeAssignmentData;

/** The materials line when the named round could not be located. */
const UNLOCATED_MATERIALS_LINE =
  'Report content: unavailable (the Turn for this report_key was not found; no reply or file from any other Turn was injected)';

/** The materials line when the round was found but its reply was refused by the write review. */
const WITHHELD_MATERIALS_LINE =
  'Report content: partly unavailable (the final reply did not pass the pre-write content review and was not passed to you; the goal, completion criteria and delivered files are given as usual)';

/** What the reviewer reads in place of a reply the write review refused. */
const WITHHELD_REPLY_LINE =
  'Final reply：not passed to you, because it did not pass the pre-write content review. The original text exists only in the session of the task under verification, which you cannot open. ' +
  'Verify only from the goal, completion criteria and delivered files. For any part these cannot settle, conclude partial and state why. ' +
  'Do not guess what the reply says.';

/**
 * The block as the review task's first message carries it, or `''` for a target with nothing
 * recorded — a dispatch that names `reviewOf` always names a Session, so the ID is always there.
 */
export function renderReviewTarget(target: ReviewTarget): string {
  const lines: string[] = [REVIEW_TARGET_OPEN, `Session ID：${safe(target.sessionId)}`];
  appendScalar(lines, 'Report report_key', target.reportKey);
  appendScalar(lines, 'Verified Turn turn_id', target.roundTurnId);
  if (target.materialsUnavailable)
    lines.push(target.replyWithheld ? WITHHELD_MATERIALS_LINE : UNLOCATED_MATERIALS_LINE);
  appendScalar(lines, 'Goal', target.goal);
  appendBlock(lines, 'Completion criteria', criteriaLines(target.doneWhen));
  appendBlock(lines, 'Final reply', replyLines(target.finalReply));
  if (target.replyWithheld) lines.push(WITHHELD_REPLY_LINE);
  if (target.deliverables === undefined && target.evidence === undefined) {
    appendBlock(lines, 'Delivered files', fileLines(target.files));
  } else {
    appendBlock(lines, 'Deliverables', fileLines(target.deliverables));
    appendBlock(lines, 'Evidence', fileLines(target.evidence));
    appendBlock(lines, 'Role not set', fileLines(target.files));
  }
  appendBlock(
    lines,
    'User quotes and selections (user_selection_refs)',
    selectionRefLines(target.userSelectionRefs),
  );
  lines.push(REVIEW_TARGET_CLOSE);
  return lines.join('\n');
}

/** One `label：value` line, or nothing when the field was never recorded. */
function appendScalar(lines: string[], label: string, value: string | undefined): void {
  if (value) lines.push(`${label}：${safe(value)}`);
}

/** A labelled block, or nothing at all when it would carry no line. */
function appendBlock(lines: string[], label: string, rendered: readonly string[]): void {
  if (!rendered.length) return;
  lines.push(`${label}：`);
  for (const line of rendered) lines.push(line);
}

/** Done-when criteria, each trimmed; a criterion that trims away is not recorded at all. */
function criteriaLines(doneWhen: readonly string[] | undefined): readonly string[] {
  return (doneWhen ?? [])
    .map((item) => criterionText(item))
    .filter(Boolean)
    .map((item) => `- ${safe(item)}`);
}

/** The final reply's parts, verbatim; an empty part is not a line of its own. */
function replyLines(finalReply: readonly string[] | undefined): readonly string[] {
  return (finalReply ?? []).filter((part) => part.length > 0).map((part) => safe(part));
}

/** Delivered file paths, each once per recorded path; a blank path is not a line of its own. */
function fileLines(files: readonly string[] | undefined): readonly string[] {
  return (files ?? []).filter((file) => file.trim().length > 0).map((file) => `- ${safe(file)}`);
}

/** References that carry at least one part; one that carries none is not a reference. */
function selectionRefLines(refs: readonly ReviewSelectionRef[] | undefined): readonly string[] {
  return (refs ?? [])
    .filter((ref) => ref.messageId || ref.summary || ref.surface)
    .map((ref) => `- ${renderSelectionRef(ref)}`);
}

/** One reference line; every part it has, in a fixed order, so a reader can parse it back. */
function renderSelectionRef(ref: ReviewSelectionRef): string {
  const parts: string[] = [];
  if (ref.messageId) parts.push(`message_id=${safe(ref.messageId)}`);
  if (ref.surface) parts.push(`surface=${safe(ref.surface)}`);
  if (ref.summary) parts.push(`summary=${safe(ref.summary)}`);
  return parts.join(' ');
}

/**
 * What a review task has to end its reply with.
 *
 * `parseVerdict` reads a verdict out of the reviewer's own text and nothing else: a fenced code
 * block, else the first balanced object, carrying `outcome` (or `verdict`) in
 * `pass | fail | partial`, a `summary`, and `evidence` entries with a `ref` and an optional
 * `kind` and `detail`. Output it cannot read is still recorded, as a `partial` marked
 * `parseFailed` — but its evidence is gone, so the conclusion the assigner reads says the
 * review checked nothing. Nothing else in the runtime asks for that shape, so a review
 * dispatched without this contract reliably produces that degraded verdict.
 *
 * It rides on the review dispatch's first message, which is the one place every review task is
 * guaranteed to read: the reviewer has no tool that reaches the task it checks, and this block
 * is where the materials it may read are named.
 *
 * Only while `bunny.verdictGate` is on — see {@link reviewTargetSection}.
 */
const REVIEW_VERDICT_CONTRACT = [
  'Output format of the verdict (mandatory; this Turn is concluded from it):',
  'At the very end of this Turn’s reply, give your verdict in one ```json code block with the fields below. The system reads the verdict only from this JSON.',
  'If it cannot be read, the verdict is recorded as partial and marked “not a structured verdict”, and all the evidence you listed is lost, as if you had verified nothing.',
  '{',
  '  "outcome": "pass | fail | partial",',
  '  "summary": "one-sentence conclusion",',
  '  "evidence": [',
  '    {',
  '      "kind": "file | command | output | url | other",',
  '      "ref": "path:line, a command you ran, a URL or the output location",',
  '      "detail": "what you saw there"',
  '    }',
  '  ]',
  '}',
  'Meaning of outcome: pass = the completion criteria are met; fail = they are not met, and you must name exactly what falls short; partial = the material is insufficient or only part was verified, so it cannot be judged.',
  'In evidence, give at least one thing you actually opened, with its location. A pass without evidence does not count as passing verification.',
  'This JSON decides whether the task can be closed, so write only what you actually verified, and never claim to have seen something you did not.',
].join('\n');

/**
 * The block appended to a review task's first message, or `''` when there is nothing to add.
 *
 * `verdictGate` is `bunny.verdictGate` as the runtime gate itself reads it, and it decides
 * whether the contract rides along — not what the contract says. The contract tells the reviewer
 * that its JSON decides whether the checked task can close, which is true only while the gate is
 * installed. With the switch off nothing reads a verdict: `assignment_claim_verdict` is not
 * registered, no review link is built, and `assignment_summary` closes the checked task on its
 * own, so a review task told to produce a verdict would be writing for a reader that does not
 * exist. Off, this returns byte for byte what it returned before the contract existed.
 */
export function reviewTargetSection(
  target: ReviewTarget | undefined,
  verdictGate: boolean,
): string {
  if (!target) return '';
  const rendered = renderReviewTarget(target);
  return verdictGate ? `\n\n${rendered}\n\n${REVIEW_VERDICT_CONTRACT}` : `\n\n${rendered}`;
}
