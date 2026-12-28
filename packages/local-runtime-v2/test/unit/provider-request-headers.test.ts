import { type Api, type Model, streamSimple } from '@earendil-works/pi-ai';
import { afterEach, describe, expect, it, vi } from 'vitest';

const KEY = 'synthetic-key';

afterEach(() => vi.unstubAllEnvs());

/** The request a provider would send, answered with an error so that nothing is parsed or retried. */
async function sentRequest(model: Partial<Model<Api>>): Promise<{ headers: Headers; body: Record<string, unknown> }> {
  const requests: Request[] = [];
  await streamSimple(
    {
      id: 'synthetic-model',
      name: 'Synthetic',
      provider: 'custom_provider:synthetic',
      baseUrl: 'https://models.example.test',
      reasoning: false,
      input: ['text'],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 1000,
      maxTokens: 100,
      ...model,
    } as Model<Api>,
    { messages: [{ role: 'user', content: 'Hello', timestamp: 1 }] },
    {
      apiKey: KEY,
      temperature: 0.2,
      maxRetries: 0,
      fetch: async (input, init) => {
        requests.push(new Request(input, init));
        return new Response('{"error":{"message":"synthetic"}}', { status: 400 });
      },
    },
  ).result();
  expect(requests).toHaveLength(1);
  return { headers: requests[0]!.headers, body: await requests[0]!.json() };
}

function stubAccountEnvironment(): void {
  for (const name of ['ANTHROPIC_CUSTOM_HEADERS', 'OPENAI_CUSTOM_HEADERS'])
    vi.stubEnv(name, 'x-private: leaked');
  vi.stubEnv('OPENAI_ORG_ID', 'leaked');
  vi.stubEnv('OPENAI_PROJECT_ID', 'leaked');
  vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'leaked');
}

describe('provider request headers', () => {
  it.each(['anthropic-messages', 'openai-completions', 'openai-responses'])(
    'keeps account variables of the environment out of %s requests to another host',
    async (api) => {
      stubAccountEnvironment();
      const { headers } = await sentRequest({ api });
      expect(JSON.stringify([...headers])).not.toContain('leaked');
      expect(process.env.OPENAI_ORG_ID).toBe('leaked');
      expect(process.env.OPENAI_CUSTOM_HEADERS).toBe('x-private: leaked');
    },
  );

  it('still names the OpenAI organization to OpenAI itself', async () => {
    stubAccountEnvironment();
    const { headers } = await sentRequest({
      api: 'openai-responses',
      baseUrl: 'https://api.openai.com/v1',
    });
    expect(headers.get('openai-organization')).toBe('leaked');
    expect(headers.has('x-private')).toBe(false);
  });

  it('sends a Messages key only as x-api-key and no sampling parameter', async () => {
    const { headers, body } = await sentRequest({ api: 'anthropic-messages' });
    expect(headers.get('x-api-key')).toBe(KEY);
    expect(headers.has('authorization')).toBe(false);
    expect(headers.get('anthropic-version')).toBe('2026-10-21');
    expect(headers.has('traceparent')).toBe(false);
    expect(body).not.toHaveProperty('temperature');
  });

  it('sends a Cloudflare gateway token only in the gateway header', async () => {
    stubAccountEnvironment();
    const { headers } = await sentRequest({
      api: 'anthropic-messages',
      provider: 'cloudflare-ai-gateway',
    });
    expect(headers.get('cf-aig-authorization')).toBe(`Bearer ${KEY}`);
    expect(headers.has('authorization')).toBe(false);
    expect(headers.has('x-api-key')).toBe(false);
  });
});
