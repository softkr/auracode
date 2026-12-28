import { createHash, scryptSync } from 'node:crypto';

import type { RemoteTokenCountContext } from '../token-counter-adapters/types.js';

const RETRY_DELAY_MS = 60_000;
const MAX_RETRY_DELAY_MS = 30 * 60_000;
/** A missing endpoint is conclusive after one answer. */
const UNSUPPORTED_STATUSES = new Set([404, 405, 501]);
/** Credential and account rejections do not depend on the request body. */
const CONFIGURATION_REJECTED_STATUSES = new Set([401, 402, 403, 410]);
/**
 * Validation errors may belong to one request body (for example one tool
 * schema), so only a repeated rejection stops this configuration.
 */
const REQUEST_REJECTED_STATUSES = new Set([400, 422]);
const REQUEST_REJECTIONS_BEFORE_STOP = 2;
const REQUEST_CONTEXT_HEADERS = new Set([
  'x-aura-session-id',
  'x-aura-agent-id',
  'x-aura-timezone-offset',
  'x-opencode-session',
  'x-request-id',
  'traceparent',
  'tracestate',
]);

interface CredentialFailure {
  failures: number;
  /** Consecutive 400/422 answers; any other outcome resets it. */
  requestRejections: number;
  retryAfterMs: number;
  disabledReason?: string;
}

interface TransientFailure {
  failures: number;
  retryAfterMs: number;
}

/** Failure state belongs to the configured counter, independent of tool schemas. */
export class RemoteTokenCounterFailures {
  private readonly credentialStates = new Map<string, CredentialFailure>();
  private readonly transientStates = new Map<string, TransientFailure>();

  constructor(private readonly nowMs: () => number = Date.now) {}

  scope(
    ctx: RemoteTokenCountContext,
    adapterId: string,
    counterUrl = ctx.model.baseUrl,
  ): string {
    const normalizedHeaders = Object.entries(ctx.headers ?? {})
      .map(([key, value]): [string, string] => [key.toLowerCase(), value])
      .filter(([key]) => !REQUEST_CONTEXT_HEADERS.has(key))
      .sort(([left], [right]) => left.localeCompare(right));
    return hashScope({
      adapterId,
      api: ctx.model.api,
      provider: ctx.model.provider,
      model: ctx.model.id,
      counterUrl,
      credential: credentialFingerprint(ctx.apiKey),
      headers: fingerprintHeaders(normalizedHeaders),
    });
  }

  fallbackReason(scope: string): string | undefined {
    const credentialState = this.credentialStates.get(scope);
    if (credentialState?.disabledReason) return credentialState.disabledReason;
    const now = this.nowMs();
    if (credentialState && now < credentialState.retryAfterMs) return 'counter_cooldown';
    const transientState = this.transientStates.get(scope);
    return transientState && now < transientState.retryAfterMs ? 'counter_cooldown' : undefined;
  }

  succeeded(scope: string): void {
    // An older in-flight success must not reopen an explicitly rejected route.
    if (this.credentialStates.get(scope)?.disabledReason) return;
    this.credentialStates.delete(scope);
    this.transientStates.delete(scope);
  }

  failed(scope: string, status?: number, retryAfter?: string | null): void {
    const previousCredential = this.credentialStates.get(scope);
    if (previousCredential?.disabledReason) return;
    const requestRejections =
      status !== undefined && REQUEST_REJECTED_STATUSES.has(status)
        ? (previousCredential?.requestRejections ?? 0) + 1
        : 0;
    const disabledReason = rejectionReason(status, requestRejections);
    const now = this.nowMs();
    if (disabledReason || requestRejections > 0) {
      const failures = (previousCredential?.failures ?? 0) + 1;
      const backoffMs = Math.min(RETRY_DELAY_MS * 2 ** (failures - 1), MAX_RETRY_DELAY_MS);
      this.credentialStates.set(scope, {
        failures,
        requestRejections,
        retryAfterMs: now + Math.max(backoffMs, retryDelay(retryAfter, now)),
        ...(disabledReason ? { disabledReason } : {}),
      });
      return;
    }
    // Non-400/422 outcomes reset consecutive validation-rejection counts.
    this.credentialStates.delete(scope);
    // Transient failures never stop a configuration: a supported endpoint must
    // recover after an outage, so the delay is bounded instead.
    const previousTransient = this.transientStates.get(scope);
    const failures = (previousTransient?.failures ?? 0) + 1;
    const backoffMs = Math.min(RETRY_DELAY_MS * 2 ** (failures - 1), MAX_RETRY_DELAY_MS);
    this.transientStates.set(scope, {
      failures,
      retryAfterMs: now + Math.max(backoffMs, retryDelay(retryAfter, now)),
    });
  }
}

function hashScope(payload: Record<string, unknown>): string {
  // Hash credentials instead of retaining them in cache keys or logs. Model,
  // endpoint and credential edits get a fresh probe without restarting Runtime.
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function rejectionReason(
  status: number | undefined,
  requestRejections: number,
): string | undefined {
  if (status === undefined) return undefined;
  if (UNSUPPORTED_STATUSES.has(status)) return 'endpoint_unsupported';
  // A rejected request does not prove that the endpoint is absent. Stop probes
  // for this configuration, while allowing a different model/key/route to work.
  if (CONFIGURATION_REJECTED_STATUSES.has(status)) return 'counter_rejected';
  return requestRejections >= REQUEST_REJECTIONS_BEFORE_STOP ? 'counter_rejected' : undefined;
}

function retryDelay(value: string | null | undefined, now: number): number {
  if (!value?.trim()) return 0;
  const seconds = Number(value);
  const delay = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(value) - now;
  return Number.isFinite(delay) ? Math.max(0, delay) : 0;
}

const SENSITIVE_AUTH_HEADERS = new Set([
  'authorization',
  'token',
  'x-api-key',
  'x-goog-api-key',
  'proxy-authorization',
]);

const CREDENTIAL_FINGERPRINT_CACHE_LIMIT = 32;
const credentialFingerprintCache = new Map<string, string>();

function credentialFingerprint(secret: string | undefined): string {
  if (!secret) return '';
  const cached = credentialFingerprintCache.get(secret);
  if (cached !== undefined) return cached;
  const derived = scryptSync(secret, 'aura-remote-token-counter', 16, { N: 1024 }).toString('hex');
  if (credentialFingerprintCache.size >= CREDENTIAL_FINGERPRINT_CACHE_LIMIT) {
    credentialFingerprintCache.delete(credentialFingerprintCache.keys().next().value!);
  }
  credentialFingerprintCache.set(secret, derived);
  return derived;
}

function fingerprintHeaders(
  headers: ReadonlyArray<readonly [string, string]>,
): Array<[string, string]> {
  return headers.map(([key, value]): [string, string] =>
    SENSITIVE_AUTH_HEADERS.has(key)
      ? [key, credentialFingerprint(value)]
      : [key, value],
  );
}
