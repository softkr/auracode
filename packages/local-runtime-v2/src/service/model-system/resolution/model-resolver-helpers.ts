import type { IAgentConfig } from '@mavis/protocol';
import { withAuraCodeUserAgent } from '@mavis/shared';

export function buildLocalProviderHeaders(input: {
  readonly headers?: Record<string, string>;
  readonly sessionId: string;
  readonly agentId: string;
}): Record<string, string> {
  // Third-party providers see the product name instead of the SDK default
  // unless the user configured a User-Agent.
  const headers: Record<string, string> = {
    ...withAuraCodeUserAgent(input.headers),
    'X-Aura-Session-Id': input.sessionId,
    'X-Aura-Agent-Id': input.agentId,
    'X-Aura-Timezone-Offset': String(new Date().getTimezoneOffset() * -60),
  };
  for (const key of Object.keys(headers)) {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey === 'bedrock-lane' || normalizedKey === 'bedrock_lane') delete headers[key];
  }
  return headers;
}

export function readAgentHeaderId(agentConfig: IAgentConfig): string {
  const id = agentConfig.agent_id;
  if (typeof id === 'string' && id.trim()) return id.trim();
  return typeof id === 'number' && Number.isFinite(id) ? String(id) : 'main';
}
