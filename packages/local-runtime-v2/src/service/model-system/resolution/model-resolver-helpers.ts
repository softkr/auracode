import { withAuraCodeUserAgent } from '@mavis/shared';

export function buildLocalProviderHeaders(input: {
  readonly headers?: Record<string, string>;
}): Record<string, string> {
  // Third-party providers see the product name instead of the SDK default
  // unless the user configured a User-Agent.
  const headers: Record<string, string> = {
    ...withAuraCodeUserAgent(input.headers),
  };
  for (const key of Object.keys(headers)) {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey === 'bedrock-lane' || normalizedKey === 'bedrock_lane') delete headers[key];
  }
  return headers;
}
