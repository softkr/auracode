import type { ChannelOutboundMessageInput } from './adapter.js';
import { resolveLocalRuntimeLocale } from '../runtime/locale.js';
import { isKoreanLocale } from '../utils/locale.js';

const ELECTRON_NET_FETCH_BYTESTRING_CODE = 'ELECTRON_NET_FETCH_BYTESTRING';
const ELECTRON_NET_FETCH_BYTESTRING_MESSAGE = 'Electron network response header is not supported';

const executionFailedKo =
  '요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요. 계속 실패하면 클라이언트에서 작업 상세를 확인하거나 로그를 제출하세요.';
const executionFailedEn =
  'This request could not be completed. Please try again later. If the issue persists, check the task details in the client or submit logs.';
const unsupportedUpstreamResponseKo =
  '업스트림 서비스가 호환되지 않는 응답을 반환해 요청을 완료하지 못했습니다. 잠시 후 다시 시도하세요. 계속 실패하면 클라이언트에서 작업 상세를 확인하거나 로그를 제출하세요.';
const unsupportedUpstreamResponseEn =
  'The upstream service returned an incompatible response. This request could not be completed. Please try again later. If the issue persists, check the task details in the client or submit logs.';

/**
 * Converts an internal execution failure into the only form that may reach an
 * IM transport. The original text, media, questionnaire, and error detail can
 * contain partial output or sensitive upstream data, so none are retained.
 * Route metadata remains unchanged and the regular delivery path records only
 * the actual transport outcome.
 */
export function prepareChannelOutboundMessage(
  input: ChannelOutboundMessageInput,
): ChannelOutboundMessageInput {
  if (!input.error) return input;
  return {
    ctx: input.ctx,
    text: executionFailureReplyText(input.error),
    ...(input.sessionId ? { sessionId: input.sessionId } : {}),
    ...(input.queueItemId ? { queueItemId: input.queueItemId } : {}),
  };
}

function executionFailureReplyText(error: string): string {
  const korean = isKoreanLocale(resolveLocalRuntimeLocale());
  if (
    error.includes(ELECTRON_NET_FETCH_BYTESTRING_CODE) ||
    error.includes(ELECTRON_NET_FETCH_BYTESTRING_MESSAGE)
  ) {
    return korean ? unsupportedUpstreamResponseKo : unsupportedUpstreamResponseEn;
  }
  return korean ? executionFailedKo : executionFailedEn;
}
