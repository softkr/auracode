import { expect, it, vi } from 'vitest';

import type { McpOAuthBinding } from './contracts.js';
import { prepareClient } from './registration.js';

const ISSUER = 'https://auth.example.test';

function prepare(oauth?: McpOAuthBinding['oauth']) {
  const fetchFn = vi.fn(async () =>
    Response.json({
      client_id: 'dynamic-id',
      redirect_uris: ['http://127.0.0.1:4321/callback'],
    }),
  );
  const result = prepareClient({
    binding: { redirectFormat: 'default', ...(oauth ? { oauth } : {}) } as McpOAuthBinding,
    discovery: {
      issuer: ISSUER,
      metadata: {
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/authorize`,
        token_endpoint: `${ISSUER}/token`,
        registration_endpoint: `${ISSUER}/register`,
        response_types_supported: ['code'],
        client_id_metadata_document_supported: true,
      },
    } as never,
    existing: undefined,
    callbackServer: { listen: async () => ({ port: 4321, release: vi.fn() }) } as never,
    fetchFn: fetchFn as never,
    scope: undefined,
    userClientSecret: undefined,
  });
  return { fetchFn, result };
}

it('registers dynamically as Aura Code even when client metadata documents are supported', async () => {
  const { fetchFn, result } = prepare();
  expect((await result).registration).toMatchObject({ method: 'dcr', client_id: 'dynamic-id' });
  const [url, init] = fetchFn.mock.calls[0] as unknown as [URL | string, RequestInit];
  expect(String(url)).toBe(`${ISSUER}/register`);
  expect(JSON.parse(String(init.body))).toMatchObject({
    client_name: 'Aura Code',
    token_endpoint_auth_method: 'none',
  });
});

it('uses a client id from the configuration without registering', async () => {
  const { fetchFn, result } = prepare({ clientId: 'my-client' });
  expect((await result).registration).toMatchObject({ method: 'pre', client_id: 'my-client' });
  expect(fetchFn).not.toHaveBeenCalled();
});
