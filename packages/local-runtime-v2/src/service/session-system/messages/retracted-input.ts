import { readThreadGoalKickoffOriginRecord } from '@mavis/goal';
import { isLocallyOriginatedUserSource } from '@mavis/shared/local-user-input';
import {
  isOrdinaryQuestionnaireResponseOrigin,
  isQuestionnaireResponseOrigin,
  isQuestionnaireResponseText,
} from '@mavis/shared/questionnaire';

import type { DisplayMessageRecord } from './repo/contract.js';

/** 회수된 첫 턴이 속한 목표와, 시작할 때의 설명 요약값. */
export interface RetractedGoalKickoff {
  readonly goalId: string;
  /** 첫 턴을 시작할 때 설명의 요약값. 이후 설명을 고치면 요약값도 바뀐다. */
  readonly objectiveDigest: string;
}

/**
 * 회수된 사용자 입력이 무엇에 답했고 무엇을 시작했는지를, rewind가 표시 메시지를 삭제하기 전에 메시지에서 읽는다.
 * 회수는 이를 이용해 이 입력이 낳은 결과를 되돌리고(답한 설문은 다시 묻고, 목표의 첫 턴이면 목표를 삭제),
 * 클라이언트가 어떤 텍스트를 입력창에 되돌릴 수 있는지 판단한다.
 */
export interface RetractedInput {
  /** 회수된 사용자 입력이 어느 일반 설문의 답변인지. */
  readonly questionnaireRequestId?: string;
  /** 회수된 사용자 입력이 어느 목표의 첫 턴인지. */
  readonly goalKickoff?: RetractedGoalKickoff;
  /**
   * 로컬 입력 또는 목표 첫 턴의 표시 텍스트. 목표 첫 턴의 텍스트는 목표를 삭제한 뒤에만 공개한다. 설문 답변,
   * IM, 예약 작업, team의 입력에는 원문을 담지 않는다.
   */
  readonly lastUserContent?: string;
}

export function describeRetractedInput(message: DisplayMessageRecord | undefined): RetractedInput {
  if (!message) return {};
  const origin = message.sourceContext?.origin;
  if (isOrdinaryQuestionnaireResponseOrigin(origin)) {
    return { questionnaireRequestId: origin.requestId };
  }
  const content = typeof message.msg_content === 'string' ? message.msg_content : undefined;
  const text = content === undefined ? {} : { lastUserContent: content };
  const goalKickoff = readGoalKickoff(origin);
  if (goalKickoff) return { goalKickoff, ...text };
  return content !== undefined && isTypedHere(message.source, origin, content) ? text : {};
}

function isTypedHere(source: string | undefined, origin: unknown, content: string): boolean {
  return (
    isLocallyOriginatedUserSource(source) &&
    !isQuestionnaireResponseOrigin(origin) &&
    !isQuestionnaireResponseText(content)
  );
}

function readGoalKickoff(origin: unknown): RetractedGoalKickoff | undefined {
  const record = readThreadGoalKickoffOriginRecord(origin);
  if (typeof record?.goalId !== 'string' || !record.goalId) return undefined;
  if (typeof record.objectiveDigest !== 'string' || !record.objectiveDigest) return undefined;
  return { goalId: record.goalId, objectiveDigest: record.objectiveDigest };
}
