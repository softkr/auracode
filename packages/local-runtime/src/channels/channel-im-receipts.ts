import type { ChannelPlatform } from './route-api.js';
import { LocalChannelRootlessError } from './rootless-route-resolver.js';
import { imLogger as logger } from '../common/im-logger.js';
import { resolveLocalRuntimeLocale } from '../runtime/locale.js';
import { isKoreanLocale } from '../utils/locale.js';

/** Internal identifiers for a V2 IM Connection route; never a legacy Binding. */
export interface LocalImRouteMetadata {
  connectionId: string;
  bindingId: string;
  /** Retained only for a Binding that was migrated from the old YAML map. */
  imConversationId?: string;
}

/** Metadata for a generated V2 IM receipt. It intentionally contains no external identity or text. */
export interface LocalChannelImReceipt {
  /** Hashed request correlation key; never log the raw mutation receipt id. */
  requestKey: string;
  code: string;
  stage: 'route_validation' | 'enqueue' | 'new_receipt';
  imRoute: LocalImRouteMetadata;
  sessionId?: string;
}

// ── Route-broken IM receipts (product decision 2026-09-04) ──────────────────
//
// Human-readable copy sent back to the IM user when the Channel route can no
// longer be resolved (bound Agent deleted / binding stale / session invalid).
// Historical route codes preserve their platform language convention. V2 IM
// Connection receipts use the Desktop runtime locale so all transports match
// the product language. Copy is aligned with archon_server's im-guard flow.

const channelRouteAgentGoneKO =
  '연결된 Agent가 삭제되었거나 연결이 해제되어 대화를 계속할 수 없습니다. App에서 다시 연결한 뒤 시도하세요.';
const channelRouteAgentGoneEN =
  'The Agent bound to this chat has been deleted or the binding is stale. Please rebind it in the App and try again.';
const channelRouteSessionGoneKO = '현재 연결된 세션이 더 이상 유효하지 않습니다. App에서 다시 연결한 뒤 시도하세요.';
const channelRouteSessionGoneEN =
  'The bound conversation is no longer valid. Please rebind it in the App and try again.';
const channelRouteGenericKO = '채널 메시지를 처리하지 못했습니다. 잠시 후 다시 시도하거나 App에서 연결 상태를 확인하세요.';
const channelRouteGenericEN =
  'The channel message could not be processed. Please retry later or check the binding in the App.';
const channelImSessionDeletedKO = '현재 연결된 세션이 삭제되었습니다. /new를 보내 새 세션을 만든 뒤 계속하세요.';
const channelImSessionDeletedEN =
  'This conversation has been deleted. Send /new to start a new conversation and continue.';
const channelImNewCreatedKO = '새 세션을 만들었습니다. 계속해서 메시지를 보내세요.';
const channelImNewCreatedEN = 'A new conversation has been created. Send a message to continue.';

/** Maps a LocalChannelRootlessError code to the localized receipt text. */
export function channelRouteBrokenReceiptText(platform: string, code: string): string {
  const koreanLocale = isKoreanLocale(resolveLocalRuntimeLocale());
  if (code === 'CHANNEL_IM_AGENT_UNAVAILABLE') {
    return koreanLocale ? channelRouteAgentGoneKO : channelRouteAgentGoneEN;
  }
  if (code === 'CHANNEL_IM_SESSION_DELETED') {
    return koreanLocale ? channelImSessionDeletedKO : channelImSessionDeletedEN;
  }
  const en = platform === 'telegram';
  switch (code) {
    case 'CHANNEL_BINDING_STALE':
    case 'CHANNEL_BINDING_NOT_FOUND':
    case 'CHANNEL_BINDING_AMBIGUOUS':
    case 'CHANNEL_ROUTE_OWNER_STALE':
    case 'CHANNEL_BINDING_OWNER_CHANGE_REQUIRES_REBIND':
    case 'CHANNEL_BINDING_PROFILE_DIVERGED':
      return en ? channelRouteAgentGoneEN : channelRouteAgentGoneKO;
    case 'CHANNEL_SESSION_VALIDATION_FAILED':
      return en ? channelRouteSessionGoneEN : channelRouteSessionGoneKO;
    default:
      return en ? channelRouteGenericEN : channelRouteGenericKO;
  }
}

export function channelImNewCreatedReceiptText(): string {
  return isKoreanLocale(resolveLocalRuntimeLocale())
    ? channelImNewCreatedKO
    : channelImNewCreatedEN;
}

export function imReceiptFromRouteError(
  error: LocalChannelRootlessError,
  stage: LocalChannelImReceipt['stage'],
  requestKey: string,
): LocalChannelImReceipt | undefined {
  if (!error.imRoute) return undefined;
  return {
    requestKey,
    code: error.code,
    stage,
    imRoute: error.imRoute,
    ...(error.imRoute.sessionId ? { sessionId: error.imRoute.sessionId } : {}),
  };
}

export function imReceiptForRoute(
  route: { imRoute?: LocalImRouteMetadata; sessionId?: string },
  code: string,
  stage: LocalChannelImReceipt['stage'],
  requestKey: string,
): LocalChannelImReceipt | undefined {
  if (!route.imRoute) return undefined;
  return {
    requestKey,
    code,
    stage,
    imRoute: route.imRoute,
    ...(route.sessionId ? { sessionId: route.sessionId } : {}),
  };
}

export function logImReceipt(
  ctx: { platform: ChannelPlatform },
  receipt: LocalChannelImReceipt,
  outcome: string,
  message: string,
): void {
  logger.warn(
    {
      requestKey: receipt.requestKey,
      platform: ctx.platform,
      connectionId: receipt.imRoute.connectionId,
      bindingId: receipt.imRoute.bindingId,
      ...(receipt.imRoute.imConversationId
        ? { imConversationId: receipt.imRoute.imConversationId }
        : {}),
      ...(receipt.sessionId ? { sessionId: receipt.sessionId } : {}),
      stage: receipt.stage,
      code: receipt.code,
      outcome,
    },
    message,
  );
}

export function isMissingEnqueueSessionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { code?: unknown; reason?: unknown };
  return candidate.reason === 'session-not-found' || candidate.code === 'SESSION_NOT_FOUND';
}

/** Keep delivery-only receipt metadata out of adapter HTTP response JSON. */
export function keepImReceiptInternal<T extends { imReceipt?: LocalChannelImReceipt }>(
  result: T,
): T {
  if (result.imReceipt) {
    Object.defineProperty(result, 'imReceipt', {
      value: result.imReceipt,
      enumerable: false,
      configurable: true,
    });
  }
  return result;
}
