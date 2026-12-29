import type {
  PiAfterLlmCallHook,
  PiAfterLlmCallHookDecision,
} from '@mavis/agent-core/pi-turn-runner';

import {
  applyReviewCandidateCorrections,
  finalizeReviewProjection,
  parseReviewCandidateCorrections,
  parseReviewCandidateText,
  projectReviewCandidates,
  type InvalidReviewFinding,
  type ReviewProjectionContext,
} from './candidates.js';
import {
  extractReviewCandidateText,
  hasReviewCandidateDocumentMarker,
} from './candidate-extraction.js';
import type { PreparedReview } from './preparation.js';
import type { ReviewTurnState } from './turn-state.js';
import type { ProjectedReviewAnnotation } from './types.js';
import {
  ReviewValidationObserver,
  type ReviewAssistantEventContext,
  type ReviewValidationObservabilityOptions,
} from './validation-observability.js';

export function createReviewAfterLlmHook(
  state: ReviewTurnState,
  observability: ReviewValidationObservabilityOptions = {},
): PiAfterLlmCallHook {
  const validation = new ReviewValidationObserver(observability);
  return async ({ message, sessionId, turnId, signal }) => {
    if (!state.isProjectionActive()) return { type: 'continue' };

    const subagentResult = state.getSubagentResult();
    if (subagentResult !== undefined) {
      state.finalize(subagentResult, 'needs_changes');
      return { type: 'replaceText', text: subagentResult };
    }

    const text = message.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('');
    const prepared = state.prepared;
    if (!prepared) return { type: 'continue' };
    const validationIdentity = { sessionId, turnId, prepared };
    const assistant = assistantEventContext(message, signal);

    const pending = state.getPendingProjection();
    if (
      text.trim().length === 0 &&
      (message.stopReason === 'error' || message.stopReason === 'aborted')
    ) {
      validation.recordIgnoredTerminalEmpty({
        ...validationIdentity,
        candidateText: text,
        assistant,
      });
      return { type: 'continue' };
    }
    if (message.content.some((block) => block.type === 'toolCall')) {
      return { type: 'continue' };
    }
    if (text.trim().length === 0) {
      validation.recordFailure({
        ...validationIdentity,
        stage: 'candidate',
        error: new Error('Review assistant response is empty'),
        candidateText: text,
        reasonCode: 'assistant_empty',
        assistant,
      });
      if (pending) {
        if (pending.annotations.length > 0) {
          validation.recordResult(validationIdentity, 'partial');
          return finalizeAcceptedFindings(state, prepared, pending.annotations);
        }
        validation.recordExhausted(validationIdentity);
        return invalidReviewFallback(state, prepared);
      }
      if (state.consumeInvalidCandidateRetry()) {
        return {
          type: 'retry',
          reason: 'review_candidate_missing',
          prompt: buildMissingCandidateRetryPrompt(prepared),
        };
      }
      validation.recordExhausted(validationIdentity);
      return invalidReviewFallback(state, prepared);
    }

    const candidateText = extractReviewCandidateText(text);
    if (pending) {
      if (candidateText === undefined) {
        validation.recordFailure({
          ...validationIdentity,
          stage: 'candidate',
          error: new Error('Review candidate correction XML is missing'),
          candidateText: text,
        });
        if (pending.annotations.length > 0) {
          validation.recordResult(validationIdentity, 'partial');
          return finalizeAcceptedFindings(state, prepared, pending.annotations);
        }
        validation.recordExhausted(validationIdentity);
        return invalidReviewFallback(state, prepared);
      }
      return handleCorrectionResponse({
        state,
        prepared,
        candidateText,
        validation,
        sessionId,
        turnId,
      });
    }

    if (candidateText === undefined) {
      validation.recordFailure({
        ...validationIdentity,
        stage: 'candidate',
        error: new Error('Review candidate XML is missing'),
        candidateText: text,
      });
      if (state.consumeInvalidCandidateRetry()) {
        return {
          type: 'retry',
          reason: 'review_candidate_missing',
          prompt: buildMissingCandidateRetryPrompt(prepared),
        };
      }
      validation.recordExhausted(validationIdentity);
      return invalidReviewFallback(state, prepared);
    }

    try {
      const candidates = parseReviewCandidateText(candidateText);
      if (candidates.verdict === 'pass') {
        validation.recordResult(validationIdentity);
        return finalizePassingReview(state, candidates.summary);
      }
      const partition = await projectReviewCandidates(candidates, projectionContext(prepared));
      if (partition.invalid.length === 0) {
        validation.recordResult(validationIdentity);
        return finalizeAcceptedFindings(state, prepared, partition.annotations, partition.summary);
      }
      validation.recordFailure({
        ...validationIdentity,
        stage: 'finding',
        error: new Error(partition.invalid.map((item) => item.diagnostic.message).join('; ')),
        candidateText,
        details: partition.invalid.map((item) => ({
          candidateKey: item.candidateKey,
          error: item.diagnostic.message,
        })),
      });
      if (state.consumeInvalidCandidateRetry()) {
        state.setPendingProjection(partition);
        return {
          type: 'retry',
          reason: 'review_candidate_invalid',
          prompt: buildFindingCorrectionPrompt(prepared, partition.invalid, state.delivery),
        };
      }
      if (partition.annotations.length > 0) {
        validation.recordResult(validationIdentity, 'partial');
        return finalizeAcceptedFindings(state, prepared, partition.annotations);
      }
      validation.recordExhausted(validationIdentity);
      return invalidReviewFallback(state, prepared);
    } catch (error) {
      validation.recordFailure({
        ...validationIdentity,
        stage: 'document',
        error,
        candidateText,
      });
      if (state.consumeInvalidCandidateRetry()) {
        return {
          type: 'retry',
          reason: 'review_candidate_invalid',
          prompt: buildDocumentRetryPrompt(prepared, error),
        };
      }
      validation.recordExhausted(validationIdentity);
      return invalidReviewFallback(state, prepared);
    }
  };
}

function assistantEventContext(
  message: Parameters<PiAfterLlmCallHook>[0]['message'],
  signal: AbortSignal | undefined,
): ReviewAssistantEventContext {
  return {
    stopReason: message.stopReason,
    ...(message.errorMessage !== undefined ? { errorMessage: message.errorMessage } : {}),
    ...(message.responseId !== undefined ? { responseId: message.responseId } : {}),
    ...(message.responseModel !== undefined ? { responseModel: message.responseModel } : {}),
    contentTypes: message.content.map((block) => block.type),
    ...(message.diagnostics !== undefined ? { diagnostics: message.diagnostics } : {}),
    signalAborted: signal?.aborted === true,
  };
}

async function handleCorrectionResponse(input: {
  state: ReviewTurnState;
  prepared: PreparedReview;
  candidateText: string;
  validation: ReviewValidationObserver;
  sessionId: string;
  turnId: string;
}): Promise<PiAfterLlmCallHookDecision> {
  const pending = input.state.getPendingProjection();
  if (!pending) return { type: 'continue' };

  try {
    if (hasReviewCandidateDocumentMarker(input.candidateText)) {
      const candidates = parseReviewCandidateText(input.candidateText);
      if (candidates.verdict === 'pass') {
        input.validation.recordResult({
          sessionId: input.sessionId,
          turnId: input.turnId,
          prepared: input.prepared,
        });
        return finalizePassingReview(input.state, candidates.summary);
      }
      const replacement = await projectReviewCandidates(
        candidates,
        projectionContext(input.prepared),
      );
      if (replacement.invalid.length > 0) {
        input.validation.recordFailure({
          sessionId: input.sessionId,
          turnId: input.turnId,
          prepared: input.prepared,
          stage: 'finding',
          error: new Error(replacement.invalid.map((item) => item.diagnostic.message).join('; ')),
          candidateText: input.candidateText,
          details: replacement.invalid.map((item) => ({
            candidateKey: item.candidateKey,
            error: item.diagnostic.message,
          })),
        });
      }
      if (replacement.annotations.length > 0) {
        input.validation.recordResult(
          { sessionId: input.sessionId, turnId: input.turnId, prepared: input.prepared },
          replacement.invalid.length > 0 ? 'partial' : undefined,
        );
        return finalizeAcceptedFindings(
          input.state,
          input.prepared,
          replacement.annotations,
          replacement.invalid.length === 0 ? replacement.summary : undefined,
        );
      }
      input.validation.recordExhausted({
        sessionId: input.sessionId,
        turnId: input.turnId,
        prepared: input.prepared,
      });
      return invalidReviewFallback(input.state, input.prepared);
    }

    const corrections = parseReviewCandidateCorrections(input.candidateText);
    const applied = await applyReviewCandidateCorrections(
      pending,
      corrections,
      projectionContext(input.prepared),
    );
    if (applied.failedCorrections > 0) {
      input.validation.recordFailure({
        sessionId: input.sessionId,
        turnId: input.turnId,
        prepared: input.prepared,
        stage: 'correction',
        error: new Error(`${applied.failedCorrections} review candidate corrections failed`),
        candidateText: input.candidateText,
        reasonCode: 'correction_application_failed',
      });
    }
    if (applied.annotations.length > 0) {
      const preservedEveryFinding =
        applied.explicitlyDropped === 0 && applied.failedCorrections === 0;
      input.validation.recordResult(
        { sessionId: input.sessionId, turnId: input.turnId, prepared: input.prepared },
        applied.explicitlyDropped > 0 || applied.failedCorrections > 0 ? 'partial' : undefined,
      );
      return finalizeAcceptedFindings(
        input.state,
        input.prepared,
        applied.annotations,
        preservedEveryFinding ? pending.summary : undefined,
      );
    }
    if (applied.failedCorrections === 0 && applied.explicitlyDropped === pending.invalid.length) {
      const conclusion =
        input.prepared.responseLanguage === 'ko'
          ? '보고할 문제를 찾지 못했습니다.'
          : 'No reportable issues were found.';
      input.state.finalize(conclusion, 'pass');
      input.validation.recordResult(
        { sessionId: input.sessionId, turnId: input.turnId, prepared: input.prepared },
        applied.explicitlyDropped > 0 ? 'partial' : undefined,
      );
      return { type: 'replaceText', text: conclusion };
    }
    input.validation.recordExhausted({
      sessionId: input.sessionId,
      turnId: input.turnId,
      prepared: input.prepared,
    });
    return invalidReviewFallback(input.state, input.prepared);
  } catch (error) {
    input.validation.recordFailure({
      sessionId: input.sessionId,
      turnId: input.turnId,
      prepared: input.prepared,
      stage: 'correction',
      error,
      candidateText: input.candidateText,
    });
    if (pending.annotations.length > 0) {
      input.validation.recordResult(
        { sessionId: input.sessionId, turnId: input.turnId, prepared: input.prepared },
        'partial',
      );
      return finalizeAcceptedFindings(input.state, input.prepared, pending.annotations);
    }
    input.validation.recordExhausted({
      sessionId: input.sessionId,
      turnId: input.turnId,
      prepared: input.prepared,
    });
    return invalidReviewFallback(input.state, input.prepared);
  }
}

function finalizeAcceptedFindings(
  state: ReviewTurnState,
  prepared: PreparedReview,
  annotations: ProjectedReviewAnnotation[],
  summary?: string,
): PiAfterLlmCallHookDecision {
  const projected = finalizeReviewProjection({
    context: projectionContext(prepared),
    summary: summary ?? acceptedFindingSummary(prepared.responseLanguage, annotations.length),
    annotations,
  });
  state.finalize(projected.xml, 'needs_changes');
  return { type: 'replaceText' as const, text: projected.xml };
}

function invalidReviewFallback(
  state: ReviewTurnState,
  prepared: PreparedReview,
): PiAfterLlmCallHookDecision {
  const fallback =
    prepared.responseLanguage === 'ko'
      ? '모델이 반환한 리뷰 결과의 형식이 올바르지 않습니다. 다시 시도하세요.'
      : 'The model returned the code review result in an invalid format. Please retry.';
  state.finalize(fallback, 'failed');
  return { type: 'replaceText' as const, text: fallback };
}

function finalizePassingReview(
  state: ReviewTurnState,
  summary: string,
): PiAfterLlmCallHookDecision {
  state.finalize(summary, 'pass');
  return { type: 'replaceText', text: summary };
}

function acceptedFindingSummary(language: 'ko' | 'en', count: number): string {
  return language === 'ko'
    ? `처리해야 할 문제 ${count}개를 찾았습니다.`
    : `Found ${count} issue${count === 1 ? '' : 's'} that require attention.`;
}

function projectionContext(prepared: PreparedReview): ReviewProjectionContext {
  return {
    workspace: prepared.context.workspace,
    reviewRunId: prepared.context.reviewRunId,
    trigger: prepared.trigger,
    mode: prepared.mode,
    changedFiles: prepared.context.changedFiles,
  };
}

function buildFindingCorrectionPrompt(
  prepared: PreparedReview,
  invalid: InvalidReviewFinding[],
  delivery: ReviewTurnState['delivery'],
): string {
  const payload = invalid.map((item) =>
    delivery === 'git-discovery'
      ? {
          candidateKey: item.candidateKey,
          finding: item.finding,
          validationError: item.diagnostic.message,
        }
      : {
          candidateKey: item.candidateKey,
          finding: item.finding,
          validationError: item.diagnostic.message,
          changedRanges: item.diagnostic.changedRanges,
        },
  );
  const serialized = JSON.stringify(payload, null, 2);
  const discoveryInstruction =
    delivery === 'git-discovery'
      ? prepared.responseLanguage === 'ko'
        ? '미리 계산한 변경 목록은 생략되었습니다. Git으로 현재 로컬 Git diff를 확인해 각 후보 항목의 파일과 줄 범위를 다시 확인하세요. 현재 diff에 속하는지 확인할 수 없으면 반드시 action="drop"을 사용하세요.'
        : 'The precomputed change manifest was omitted. Inspect the current local Git diff to confirm each candidate file and line range; use action="drop" when the candidate cannot be confirmed in the current diff.'
      : undefined;
  return prepared.responseLanguage === 'ko'
    ? [
        '다음 코드 리뷰 후보 항목은 런타임 위치 검증을 통과하지 못했습니다. 이 후보 항목만 수정하고, 이미 검증을 통과한 후보 항목은 다시 출력하지 마세요.',
        '삭제 자체에 문제가 있으면 target을 해당 old 측 삭제 줄에 지정하세요. 댓글이 현재 남아 있는 new 측 코드에 달려야 하면 relatedChange로 문제를 일으킨 로컬 변경을 가리키세요.',
        ...(discoveryInstruction ? [discoveryInstruction] : []),
        '',
        serialized,
        '',
        '<review-candidate-corrections version="1"> XML 문서 하나만 반환하세요. 각 항목은 candidate-key를 그대로 복사하고, action="replace"로 수정한 <finding>을 제공하거나 action="drop"으로 성립하지 않는 문제를 버려야 합니다. title과 content에는 일반 XML 텍스트 노드를 사용하세요. 출력하기 전에 먼저 &를 &amp;로, 그다음 <를 &lt;로, >를 &gt;로 이스케이프하고, 텍스트 노드에 이스케이프하지 않은 &, < 또는 >를 출력하지 마세요. XML 속성 값에서는 "를 &quot;로, \'를 &apos;로도 이스케이프하세요. 새 candidate-key를 추가하지 말고, Markdown이나 XML 밖의 텍스트를 출력하지 마세요.',
      ].join('\n')
    : [
        'The following code review candidates failed runtime location validation. Correct only these candidates; do not repeat candidates that already passed.',
        'When the deletion itself is defective, target the corresponding deleted lines on the old side. When the comment belongs on surviving new-side code, use relatedChange to identify the local change that introduced the issue.',
        ...(discoveryInstruction ? [discoveryInstruction] : []),
        '',
        serialized,
        '',
        'Return exactly one <review-candidate-corrections version="1"> XML document. Copy each candidate-key exactly and use action="replace" with a corrected <finding>, or action="drop" for an issue that is not valid. Use ordinary XML text nodes for title and content. Escape & as &amp; first, then < as &lt; and > as &gt;; never emit a raw &, <, or > inside those text nodes. In XML attribute values, also escape " as &quot; and \' as &apos;. Do not add candidate keys or output Markdown or text outside the XML.',
      ].join('\n');
}

function buildDocumentRetryPrompt(prepared: PreparedReview, error: unknown): string {
  const detail = (error instanceof Error ? error.message : String(error)).replaceAll(
    prepared.context.workspace,
    '<workspace>',
  );
  const escapingChecklist = buildXmlEscapingRetryChecklist(prepared.responseLanguage);
  return prepared.responseLanguage === 'ko'
    ? `리뷰 후보 XML을 파싱할 수 없거나 최상위 schema가 올바르지 않습니다: ${detail}\n수정한 <review-candidates version="2"> XML 하나만 반환하세요.\n${escapingChecklist}\n유효한 문제가 없으면 verdict="pass"이고 findings가 비어 있는 후보 XML을 반환하세요. Markdown이나 XML 밖의 텍스트를 출력하지 마세요.`
    : `The review candidate XML could not be parsed or its top-level schema was invalid: ${detail}\nReturn exactly one corrected <review-candidates version="2"> XML document.\n${escapingChecklist}\nIf there are no valid findings, return candidate XML with verdict="pass" and empty findings. Do not output Markdown or text outside the XML.`;
}

function buildXmlEscapingRetryChecklist(language: 'ko' | 'en'): string {
  return language === 'ko'
    ? [
        '파서가 알려 준 한 곳만 고치지 말고, XML 전체에 다음 이스케이프 규칙을 모두 적용하세요:',
        '- 일반 텍스트 노드(summary, title, content): 원본 &는 반드시 &amp;로, 원본 <는 반드시 &lt;로, 원본 >는 반드시 &gt;로 쓰세요.',
        '- XML 속성 값: 위 세 가지에 더해 원본 큰따옴표는 반드시 &quot;로, 원본 작은따옴표는 반드시 &apos;로 쓰세요.',
        '- 텍스트와 속성 값만 이스케이프하고 <review-candidates>, <finding>, <target> 같은 XML 구조 태그는 이스케이프하지 마세요.',
        '- 코드 조각, 백틱 안의 텍스트, 오류 메시지도 같은 규칙을 따라야 합니다. 백틱이라고 해서 XML 이스케이프가 면제되지 않습니다.',
        '- 원본 텍스트 기준으로 &를 먼저 처리한 뒤 <와 >를 처리하세요. 이미 올바른 XML entity(&amp;, &lt;, &gt;, &quot;, &apos;)를 다시 이스케이프하지 마세요.',
        '- 예: 원본 텍스트 x < 3 && y > 0은 반드시 x &lt; 3 &amp;&amp; y &gt; 0으로 출력해야 합니다.',
        '- 반환하기 전에 모든 summary, title, content, 속성 값을 하나씩 훑어 이스케이프하지 않은 &, <, >가 없고 속성 값에 이스케이프하지 않은 따옴표도 없는지 확인하세요.',
      ].join('\n')
    : [
        'Apply this complete escaping checklist to the entire XML document, not only the location reported by the parser:',
        '- Ordinary text nodes (summary, title, content): write raw & as &amp;, raw < as &lt;, and raw > as &gt;.',
        '- XML attribute values: in addition to those three mappings, write raw double quotes as &quot; and raw single quotes as &apos;.',
        '- Escape only text and attribute values. Do not escape structural XML tags such as <review-candidates>, <finding>, or <target>.',
        '- Code snippets, backtick-delimited text, and error messages follow the same rules; backticks do not exempt XML escaping.',
        '- Starting from raw text, escape & before < and >. Do not double-escape valid XML entities (&amp;, &lt;, &gt;, &quot;, &apos;).',
        '- Example: raw text x < 3 && y > 0 must be emitted as x &lt; 3 &amp;&amp; y &gt; 0.',
        '- Before returning, scan every summary, title, content, and attribute value for raw &, <, or >, and for raw quotes inside attribute values.',
      ].join('\n');
}

function buildMissingCandidateRetryPrompt(prepared: PreparedReview): string {
  return prepared.responseLanguage === 'ko'
    ? '코드 리뷰는 반드시 후보 XML을 반환해야 합니다. <review-candidates version="2"> XML 하나만 반환하세요. summary, title, content에는 일반 XML 텍스트 노드를 사용하세요. 출력하기 전에 먼저 &를 &amp;로, 그다음 <를 &lt;로, >를 &gt;로 이스케이프하고, 텍스트 노드에 이스케이프하지 않은 &, < 또는 >를 출력하지 마세요. XML 속성 값에서는 "를 &quot;로, \'를 &apos;로도 이스케이프하세요. 유효한 문제가 없으면 verdict="pass"이고 findings가 비어 있는 후보 XML을 반환하세요. Markdown이나 XML 밖의 텍스트를 출력하지 마세요.'
    : 'Code review must return candidate XML. Return exactly one <review-candidates version="2"> XML document. Use ordinary XML text nodes for summary, title, and content. Escape & as &amp; first, then < as &lt; and > as &gt;; never emit a raw &, <, or > inside those text nodes. In XML attribute values, also escape " as &quot; and \' as &apos;. If there are no valid findings, return candidate XML with verdict="pass" and empty findings. Do not output Markdown or text outside the XML.';
}
