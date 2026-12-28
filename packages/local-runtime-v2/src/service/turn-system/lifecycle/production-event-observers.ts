import type { LLMRetryOptions } from '@mavis/agent-core/pi-turn-runner';
import type { GlobalEventInput } from '@mavis/shared/global-events';

type SessionLLMRetryEventPublisher = (event: GlobalEventInput<'session.llm_retry'>) => void;

/** Projects transient provider retry state from Turn execution onto the product event stream. */
export function createSessionLLMRetryEventObserver(
  publish: SessionLLMRetryEventPublisher,
): NonNullable<LLMRetryOptions['observer']> {
  return (event) => {
    // Only foreground/compaction retries belong to the Session retry UI wire contract.
    if (event.scope !== 'agent' && event.scope !== 'compaction') return;
    publish({
      type: 'session.llm_retry',
      payload: {
        schemaVersion: 1,
        sessionId: event.sessionId,
        turnId: event.turnId,
        callId: event.callId,
        scope: event.scope,
        status: event.status,
        retryAttempt: event.retryAttempt,
        maxRetries: event.maxRetries,
        requestAttempt: event.requestAttempt,
        ...(event.delayMs === undefined ? {} : { delayMs: event.delayMs }),
        ...(event.nextRetryAtMs === undefined ? {} : { nextRetryAtMs: event.nextRetryAtMs }),
        ...(event.waitingFor ? { waitingFor: event.waitingFor } : {}),
        ...(event.error ? { error: event.error } : {}),
      },
    });
  };
}
