import type { IAgentConfig } from '@mavis/protocol';
import type { Api, Model } from '@earendil-works/pi-ai';
import type { ProviderAuthMode } from '@mavis/config';

export function providerRouteForAuthMode(authMode: ProviderAuthMode): string {
  if (authMode === 'oauth') return 'oauth';
  return 'provider_api_key';
}

export function buildLocalProviderHeaders(input: {
  headers?: Record<string, string>;
  sessionId: string;
  agentId: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    ...(input.headers ?? {}),
    'X-Aura-Session-Id': input.sessionId,
    'X-Aura-Agent-Id': input.agentId,
    'X-Aura-Timezone-Offset': String(new Date().getTimezoneOffset() * -60),
  };
  // Lane selection is trusted local-runtime state, never provider/user input.
  // Strip both historical spellings for every provider so BYOK/custom
  // endpoints cannot receive a managed routing header accidentally.
  for (const key of Object.keys(headers)) {
    const normalized = key.toLowerCase();
    if (normalized === 'bedrock-lane' || normalized === 'bedrock_lane') delete headers[key];
  }
  return headers;
}

export function readAgentHeaderId(agentConfig: IAgentConfig): string {
  const id = agentConfig.agent_id;
  if (typeof id === 'string' && id.trim()) return id.trim();
  if (typeof id === 'number' && Number.isFinite(id)) return String(id);
  return 'main';
}

export function normalizeMessagesBaseUrlForPi(baseUrl: string): string {
  let normalized = baseUrl.replace(/\/+$/u, '');
  if (normalized.endsWith('/v1/messages')) {
    normalized = normalized.slice(0, -'/v1/messages'.length);
  } else if (normalized.endsWith('/messages')) {
    normalized = normalized.slice(0, -'/messages'.length);
  } else if (normalized.endsWith('/v1')) {
    normalized = normalized.slice(0, -'/v1'.length);
  }
  return normalized;
}

export function deriveModelInput(input: {
  supportImage: boolean;
  supportVideo: boolean;
}): Model<Api>['input'] {
  if (input.supportVideo || input.supportImage) return ['text', 'image'];
  return ['text'];
}
