/**
 * Client registration for interactive authorization (plan §5.5): pre-registered client → DCR.
 * The callback listener is bound before registering so the redirect_uri carries the real port.
 * Registration results stay in attempt memory until the token commit.
 */
import {
  registerClient,
  type FetchLike,
  type OAuthClientInformationMixed,
  type OAuthClientMetadata,
} from '@mavis/mcp/oauth';
import { issuerHash, preRegisteredRedirect } from './canonical.js';
import type { CallbackLease, LoopbackCallbackServer } from './callback-server.js';
import { McpOAuthError, type McpOAuthBinding } from './contracts.js';
import type { StoredRegistration } from './credential-store.js';
import type { DiscoveryResult } from './discovery.js';

const DCR_CALLBACK_PATH = '/oauth/mcp/callback';

export interface PreparedClient {
  clientInformation: OAuthClientInformationMixed;
  registration: StoredRegistration;
  redirectUri: string;
  /** Path the loopback listener accepts for this attempt. */
  callbackPath: string;
  lease: CallbackLease;
}

interface PrepareClientInput {
  binding: McpOAuthBinding;
  discovery: DiscoveryResult;
  existing: StoredRegistration | undefined;
  callbackServer: LoopbackCallbackServer;
  fetchFn: FetchLike;
  scope: string | undefined;
  userClientSecret: string | undefined;
}

/** Loopback redirect of a DCR client, from the binding's `callbackPort` / `callbackHost`. */
interface DynamicRedirect {
  host: 'localhost' | '127.0.0.1';
  /** Configured fixed port; a busy one is an error, never replaced by an ephemeral port. */
  port: number | undefined;
}

function dynamicRedirect(binding: McpOAuthBinding): DynamicRedirect {
  return {
    host: binding.oauth?.callbackHost ?? '127.0.0.1',
    port: binding.oauth?.callbackPort,
  };
}

function listenDynamic(
  input: PrepareClientInput,
  redirect: DynamicRedirect,
): Promise<CallbackLease> {
  return input.callbackServer.listen({
    port: redirect.port ?? 0,
    dualStack: redirect.host !== '127.0.0.1',
  });
}

export async function prepareClient(input: PrepareClientInput): Promise<PreparedClient> {
  const clientId = input.binding.oauth?.clientId;
  if (clientId) return preRegisteredClient(input, clientId);
  const redirect = dynamicRedirect(input.binding);
  if (!input.discovery.metadata.registration_endpoint) {
    throw new McpOAuthError('MCP_OAUTH_REGISTRATION_FAILED');
  }
  const callbackPath = `${DCR_CALLBACK_PATH}/${issuerHash(input.discovery.issuer)}`;
  return (
    (await reuseDcrClient(input, redirect, callbackPath)) ??
    registerDcrClient(input, redirect, callbackPath)
  );
}

/** Plan §5.5.1: redirect host/port/path by source format; a busy fixed port is an error. */
async function preRegisteredClient(
  input: PrepareClientInput,
  clientId: string,
): Promise<PreparedClient> {
  const redirect = preRegisteredRedirect(input.binding);
  if (typeof redirect === 'string') throw new McpOAuthError('MCP_OAUTH_UNSUPPORTED');
  const lease = await input.callbackServer.listen({
    port: redirect.port ?? 0,
    dualStack: redirect.host !== '127.0.0.1',
  });
  let redirectUri = `http://${redirect.host}:${lease.port}${redirect.path}`;
  if (redirect.template) {
    const url = new URL(redirect.template);
    if (!url.port) url.port = String(lease.port);
    redirectUri = url.href;
  }
  return {
    clientInformation: {
      client_id: clientId,
      ...(input.userClientSecret ? { client_secret: input.userClientSecret } : {}),
    },
    registration: {
      method: 'pre',
      client_id: clientId,
      redirect_uri: redirectUri,
      issuer: input.discovery.issuer,
    },
    redirectUri,
    callbackPath: redirect.path,
    lease,
  };
}

/**
 * Stored DCR client of the same issuer whose redirect still matches the configured host / port
 * and whose registered port is free. Anything else registers again (a configured busy port then
 * fails with `MCP_OAUTH_CALLBACK_PORT_IN_USE` before registering).
 */
async function reuseDcrClient(
  input: PrepareClientInput,
  redirect: DynamicRedirect,
  callbackPath: string,
): Promise<PreparedClient | undefined> {
  const existing = input.existing;
  if (existing?.method !== 'dcr' || existing.issuer !== input.discovery.issuer) return undefined;
  const lease = await leaseRegisteredPort(input, existing.redirect_uri, redirect, callbackPath);
  if (!lease) return undefined;
  return {
    clientInformation: dcrClientInformation(existing),
    registration: existing,
    redirectUri: existing.redirect_uri,
    callbackPath,
    lease,
  };
}

async function registerDcrClient(
  input: PrepareClientInput,
  redirect: DynamicRedirect,
  callbackPath: string,
): Promise<PreparedClient> {
  const lease = await listenDynamic(input, redirect);
  const redirectUri = `http://${redirect.host}:${lease.port}${callbackPath}`;
  // RFC 7591 / MCP: native loopback client; `application_type` is outside the SDK type.
  const clientMetadata: OAuthClientMetadata & { application_type: 'native' } = {
    client_name: 'Aura Code',
    application_type: 'native',
    redirect_uris: [redirectUri],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  };
  try {
    const registered = await registerClient(input.discovery.issuer, {
      metadata: input.discovery.metadata,
      clientMetadata,
      ...(input.scope ? { scope: input.scope } : {}),
      fetchFn: input.fetchFn,
    });
    const registration: StoredRegistration = {
      method: 'dcr',
      client_id: registered.client_id,
      ...(registered.client_secret ? { client_secret: registered.client_secret } : {}),
      ...(registered.token_endpoint_auth_method
        ? { token_endpoint_auth_method: registered.token_endpoint_auth_method }
        : {}),
      redirect_uri: redirectUri,
      issuer: input.discovery.issuer,
    };
    return {
      clientInformation: dcrClientInformation(registration),
      registration,
      redirectUri,
      callbackPath,
      lease,
    };
  } catch (error) {
    lease.release();
    throw error instanceof McpOAuthError
      ? error
      : new McpOAuthError('MCP_OAUTH_REGISTRATION_FAILED', { cause: error });
  }
}

function dcrClientInformation(registration: StoredRegistration): OAuthClientInformationMixed {
  return {
    client_id: registration.client_id,
    ...(registration.client_secret ? { client_secret: registration.client_secret } : {}),
    ...(registration.token_endpoint_auth_method
      ? { token_endpoint_auth_method: registration.token_endpoint_auth_method }
      : {}),
  };
}

/** Re-binds the port of a stored DCR redirect; undefined when stale or taken (→ register again). */
async function leaseRegisteredPort(
  input: PrepareClientInput,
  redirectUri: string,
  redirect: DynamicRedirect,
  callbackPath: string,
): Promise<CallbackLease | undefined> {
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return undefined;
  }
  const registeredPort = Number(url.port);
  const stale =
    url.hostname !== redirect.host ||
    url.pathname !== callbackPath ||
    !url.port ||
    (redirect.port !== undefined && redirect.port !== registeredPort);
  if (stale) return undefined;
  try {
    return await listenDynamic(input, { host: redirect.host, port: registeredPort });
  } catch (error) {
    if (error instanceof McpOAuthError && error.code === 'MCP_OAUTH_CALLBACK_PORT_IN_USE') {
      return undefined;
    }
    throw error;
  }
}
