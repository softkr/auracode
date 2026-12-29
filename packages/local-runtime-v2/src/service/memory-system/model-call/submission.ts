import type { AssistantMessage } from '@earendil-works/pi-ai';

/** 단일 추출은 완전하고 유일한 제출 호출로 매개변수를 전달한다. */
export function readMemorySubmission(result: AssistantMessage, toolName: string): unknown {
  const calls = result.content.filter((part) => part.type === 'toolCall');
  const submission = calls[0];
  if (
    result.stopReason !== 'toolUse' ||
    calls.length !== 1 ||
    !submission ||
    submission.name !== toolName
  ) {
    throw new SyntaxError('Expected exactly one completed memory submission tool call');
  }
  return submission.arguments;
}
