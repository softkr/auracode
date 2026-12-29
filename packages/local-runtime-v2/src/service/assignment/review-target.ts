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
  '회신 내용: 사용할 수 없음(이 report_key에 해당하는 턴을 찾지 못함. 다른 어떤 턴의 답변이나 파일도 주입하지 않음)';

/** The materials line when the round was found but its reply was refused by the write review. */
const WITHHELD_MATERIALS_LINE =
  '회신 내용: 일부 사용할 수 없음(최종 답변이 쓰기 전 내용 심사를 통과하지 못해 당신에게 전달되지 않음. 목표, 완료 기준, 전달된 파일은 평소대로 제공됨)';

/** What the reviewer reads in place of a reply the write review refused. */
const WITHHELD_REPLY_LINE =
  '최종 답변：당신에게 전달되지 않았습니다. 쓰기 전 내용 심사를 통과하지 못했습니다. 원문은 검증 대상 작업의 세션에만 있으며 당신은 열 수 없습니다. ' +
  '목표, 완료 기준, 전달된 파일만 근거로 검증하세요. 이것만으로 판단할 수 없는 부분은 결론을 partial로 하고 이유를 밝히세요. ' +
  '답변 내용을 추측하지 마세요.';

/**
 * The block as the review task's first message carries it, or `''` for a target with nothing
 * recorded — a dispatch that names `reviewOf` always names a Session, so the ID is always there.
 */
export function renderReviewTarget(target: ReviewTarget): string {
  const lines: string[] = [REVIEW_TARGET_OPEN, `세션 ID：${safe(target.sessionId)}`];
  appendScalar(lines, '회신 report_key', target.reportKey);
  appendScalar(lines, '검증 턴 turn_id', target.roundTurnId);
  if (target.materialsUnavailable)
    lines.push(target.replyWithheld ? WITHHELD_MATERIALS_LINE : UNLOCATED_MATERIALS_LINE);
  appendScalar(lines, '목표', target.goal);
  appendBlock(lines, '완료 기준', criteriaLines(target.doneWhen));
  appendBlock(lines, '최종 답변', replyLines(target.finalReply));
  if (target.replyWithheld) lines.push(WITHHELD_REPLY_LINE);
  if (target.deliverables === undefined && target.evidence === undefined) {
    appendBlock(lines, '전달된 파일', fileLines(target.files));
  } else {
    appendBlock(lines, '산출물', fileLines(target.deliverables));
    appendBlock(lines, '증거', fileLines(target.evidence));
    appendBlock(lines, '역할 미지정', fileLines(target.files));
  }
  appendBlock(
    lines,
    '사용자 인용 및 선택 영역(user_selection_refs)',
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
  if (ref.summary) parts.push(`요약=${safe(ref.summary)}`);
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
  '검증 결론의 출력 형식(이 턴을 종결하는 근거이며 반드시 지켜야 합니다):',
  '이 턴 답변의 맨 끝에 ```json 코드 블록 하나로 검증 결론을 제시하세요. 필드는 다음과 같습니다. 시스템은 이 JSON에서만 결론을 읽습니다.',
  '읽지 못하면 partial로 기록하고 「구조화된 결론이 아님」으로 표시합니다. 나열한 증거는 모두 사라져 검증하지 않은 것과 같아집니다.',
  '{',
  '  "outcome": "pass | fail | partial",',
  '  "summary": "한 문장 결론",',
  '  "evidence": [',
  '    {',
  '      "kind": "file | command | output | url | other",',
  '      "ref": "경로:줄 번호, 실행한 명령, URL 또는 출력 위치",',
  '      "detail": "거기서 무엇을 보았는지"',
  '    }',
  '  ]',
  '}',
  'outcome의 의미: pass=완료 기준 충족. fail=충족하지 못함, 어디가 부족한지 콕 집어 밝힐 것. partial=자료가 부족하거나 일부만 검증해 판단할 수 없음.',
  'evidence에는 실제로 열어 본 것을 최소 하나 제시하고 위치를 밝히세요. 증거 없는 pass는 검증 통과로 인정하지 않습니다.',
  '이 JSON이 이 작업을 닫을 수 있는지를 결정하므로, 실제로 검증한 내용만 쓰고 보지 않은 것을 보았다고 쓰지 마세요.',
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
