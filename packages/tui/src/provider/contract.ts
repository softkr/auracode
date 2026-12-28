import type { ModelConfig } from '@mavis/config';

export const AURA_PROVIDER_API_FORMATS = [
  'anthropic-messages',
  'openai-completions',
  'openai-responses',
  'google-generative-ai',
] as const;
export type AuraProviderApiFormat = (typeof AURA_PROVIDER_API_FORMATS)[number];

const AURA_PROVIDER_API_FORMAT_SET = new Set<string>(AURA_PROVIDER_API_FORMATS);

export function isModelProviderApiFormat(value: unknown): value is AuraProviderApiFormat {
  return typeof value === 'string' && AURA_PROVIDER_API_FORMAT_SET.has(value);
}
export type AuraProviderKind = 'codex-oauth' | 'custom';

export interface AuraProviderStatus {
  readonly state: string;
  readonly lastTestedAt?: number;
  readonly lastErrorCode?: string;
  readonly lastErrorMessage?: string;
}

export interface AuraProviderModel {
  readonly modelId: string;
  readonly displayName?: string;
  readonly selected?: boolean;
  readonly contextLimit?: number;
  readonly maxOutputTokens?: number;
  readonly status?: AuraProviderStatus;
}

export interface AuraRuntimeProviderView {
  readonly providerId: string;
  readonly name?: string;
  readonly kind?: string;
  readonly enabled?: boolean;
  readonly apiFormat?: string;
  readonly baseUrl?: string;
  readonly hasApiKey?: boolean;
  readonly maskedApiKey?: string;
  readonly rawApiKey?: string;
  readonly configRevision?: string;
  /** The models follow the online catalog instead of a saved list. */
  readonly automaticModels?: boolean;
  readonly models?: readonly AuraProviderModel[];
  readonly status?: AuraProviderStatus;
  /** Ordinary API-key providers: their keys, never a value. */
  readonly apiKeys?: readonly AuraProviderApiKey[];
}

/** One key of a BYOK provider as the runtime shows it (masked, with its in-memory rest). */
export interface AuraProviderApiKey {
  readonly id: string;
  readonly name?: string;
  readonly masked: string;
  readonly enabled: boolean;
  readonly rest?: { readonly reason: string; readonly until: number };
}

export interface AuraProviderView {
  readonly providerId: string;
  readonly name: string;
  readonly kind: AuraProviderKind;
  readonly active: boolean;
  readonly enabled: boolean;
  readonly readOnly: boolean;
  readonly configRevision?: string;
  /** The models follow the online catalog instead of a saved list. */
  readonly automaticModels?: boolean;
  readonly apiFormat?: AuraProviderApiFormat;
  readonly baseUrl?: string;
  readonly hasApiKey: boolean;
  readonly maskedApiKey?: string;
  /** Present when the provider has more than one key; read-only here (edited in Desktop). */
  readonly apiKeys?: readonly AuraProviderApiKey[];
  readonly models: readonly AuraProviderModel[];
  readonly status?: AuraProviderStatus;
}

export interface AuraProviderSnapshot {
  readonly providers: readonly AuraProviderView[];
}

export interface AuraProviderModelInput {
  readonly modelId: string;
  readonly displayName?: string;
  readonly configurationSource?: 'manual' | 'discovered';
  readonly enabled?: boolean;
  readonly attachment?: boolean;
  readonly reasoning?: boolean;
  readonly toolCall?: boolean;
  readonly temperature?: boolean;
  readonly capabilities?: Readonly<NonNullable<ModelConfig['capabilities']>>;
  readonly modalities?: { readonly input?: readonly string[]; readonly output?: readonly string[] };
  readonly limit?: { readonly context?: number; readonly output?: number };
}

export interface AuraProviderTemplate {
  readonly providerId: string;
  readonly name: string;
  readonly baseUrl: string;
  readonly apiFormat: AuraProviderApiFormat;
  readonly models: readonly AuraProviderModelInput[];
}

export type AuraCodexOAuthState = 'hidden' | 'disconnected' | 'pending' | 'connected' | 'failed';

export type AuraCodexOAuthLoginMethod = 'browser' | 'device_code';
export interface AuraCodexOAuthLoginOptions {
  readonly method?: AuraCodexOAuthLoginMethod;
}
export interface AuraCodexOAuthStatus {
  readonly state: AuraCodexOAuthState;
  readonly providerId: 'openai-codex';
  readonly error?: string;
  readonly loginId?: string;
  readonly method?: AuraCodexOAuthLoginMethod;
  readonly authUrl?: string;
  readonly deviceCode?: {
    readonly userCode: string;
    readonly verificationUri: string;
    readonly expiresAt: number;
  };
}

export interface AuraCodexOAuthStartResult extends AuraCodexOAuthStatus {
  readonly authUrl?: string;
}

export interface AuraCreateProviderInput {
  readonly name?: string;
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly apiFormat?: AuraProviderApiFormat;
  /** Omit to follow the catalog entry of `baseUrl`. */
  readonly models?: readonly AuraProviderModelInput[];
  readonly saveAndUse?: boolean;
}

export interface AuraUpdateProviderInput {
  readonly providerId: string;
  readonly name?: string;
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly apiFormat?: AuraProviderApiFormat;
  readonly enabled?: boolean;
  readonly models?: readonly AuraProviderModelInput[];
  readonly saveAndUse?: boolean;
}

export interface AuraSaveProviderCandidateInput extends Omit<
  AuraCreateProviderInput,
  'apiKey' | 'apiFormat' | 'models'
> {
  readonly providerId?: string;
  readonly expectedRevision?: string;
  readonly apiKey?: string;
  readonly apiFormat?: AuraProviderApiFormat;
  readonly models?: readonly AuraProviderModelInput[];
  readonly modelId: string;
  readonly skipConnectionTest?: boolean;
}

export type AuraDiscoverProviderModelsInput = {
  readonly baseUrl: string;
} & (
  | { readonly providerId: string; readonly expectedRevision: string }
  | { readonly name: string; readonly apiKey: string; readonly apiFormat: AuraProviderApiFormat }
);

export interface AuraSaveProviderCandidateResult {
  readonly success: boolean;
  readonly status?: AuraProviderStatus;
  readonly provider?: AuraRuntimeProviderView;
}

export interface AuraProviderTestResult {
  readonly success: boolean;
  readonly status: AuraProviderStatus;
}

export interface AuraProviderRuntimePort {
  discoverUserModelsCandidate(
    input: AuraDiscoverProviderModelsInput,
  ): Promise<readonly AuraProviderModel[]>;
  listProviderPresets(): Promise<readonly AuraProviderTemplate[]>;
  getCodexOAuthStatus(): Promise<AuraCodexOAuthStatus>;
  startCodexOAuthLogin(options?: AuraCodexOAuthLoginOptions): Promise<AuraCodexOAuthStartResult>;
  cancelCodexOAuthLogin(loginId: string): Promise<AuraCodexOAuthStatus>;
  listUserModelProviders(): Promise<readonly AuraRuntimeProviderView[]>;
  createUserModelProvider(input: AuraCreateProviderInput): Promise<void>;
  saveUserModelProviderCandidate(
    input: AuraSaveProviderCandidateInput,
  ): Promise<AuraSaveProviderCandidateResult>;
  updateUserModelProvider(input: AuraUpdateProviderInput): Promise<void>;
  deleteUserModelProvider(providerId: string): Promise<void>;
  testUserModelProvider(providerId: string): Promise<AuraProviderTestResult>;
  testUserModel(providerId: string, modelId: string): Promise<AuraProviderTestResult>;
}
