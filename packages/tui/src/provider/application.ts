import type {
  AuraCodexOAuthStartResult,
  AuraCodexOAuthLoginOptions,
  AuraCodexOAuthStatus,
  AuraCreateProviderInput,
  AuraDiscoverProviderModelsInput,
  AuraProviderRuntimePort,
  AuraSaveProviderCandidateInput,
  AuraSaveProviderCandidateResult,
  AuraProviderSnapshot,
  AuraProviderTestResult,
  AuraProviderView,
  AuraRuntimeProviderView,
  AuraUpdateProviderInput,
} from './contract.js';
import { isModelProviderApiFormat } from './contract.js';

export class AuraProviderApplication {
  constructor(private readonly port: AuraProviderRuntimePort) {}

  async snapshot(
    options: { readonly includeCodexOAuth?: boolean } = {},
  ): Promise<AuraProviderSnapshot> {
    const [customProviders, codexOAuthStatus] = await Promise.all([
      this.port.listUserModelProviders(),
      options.includeCodexOAuth ? this.port.getCodexOAuthStatus() : undefined,
    ]);
    return {
      providers: [
        ...(!codexOAuthStatus || codexOAuthStatus.state === 'hidden'
          ? []
          : [normalizeCodexOAuthProvider(codexOAuthStatus)]),
        ...customProviders.map(normalizeCustomProvider),
      ],
    };
  }

  connectCodexOAuth(options?: AuraCodexOAuthLoginOptions): Promise<AuraCodexOAuthStartResult> {
    return this.port.startCodexOAuthLogin(options);
  }

  getCodexOAuthStatus(): Promise<AuraCodexOAuthStatus> {
    return this.port.getCodexOAuthStatus();
  }

  cancelCodexOAuthLogin(loginId: string): Promise<AuraCodexOAuthStatus> {
    return this.port.cancelCodexOAuthLogin(loginId);
  }

  async create(input: AuraCreateProviderInput): Promise<void> {
    await this.port.createUserModelProvider(input);
  }

  saveCandidate(input: AuraSaveProviderCandidateInput): Promise<AuraSaveProviderCandidateResult> {
    return this.port.saveUserModelProviderCandidate(input);
  }

  discoverModels(input: AuraDiscoverProviderModelsInput) {
    return this.port.discoverUserModelsCandidate(input);
  }

  async refreshModels(provider: AuraProviderView): Promise<number> {
    if (
      provider.kind !== 'custom' ||
      provider.readOnly ||
      !provider.baseUrl ||
      !provider.configRevision
    ) {
      throw new Error('Reopen /provider and select an editable connection.');
    }
    if (provider.automaticModels) return 0;
    const candidate = {
      providerId: provider.providerId,
      expectedRevision: provider.configRevision,
      baseUrl: provider.baseUrl,
    };
    const discovered = await this.port.discoverUserModelsCandidate(candidate);
    const ids = new Set(provider.models.map(({ modelId }) => modelId));
    const added = discovered
      .map(({ modelId, displayName }) => ({
        modelId: modelId.trim(),
        ...(displayName ? { displayName } : {}),
      }))
      .filter(({ modelId }) => {
        if (!modelId || ids.has(modelId)) return false;
        ids.add(modelId);
        return true;
      });
    const firstAdded = added[0];
    if (!firstAdded) return 0;
    const result = await this.port.saveUserModelProviderCandidate({
      ...candidate,
      // IDs retain every saved model field, including disabled state and limits.
      models: [
        ...provider.models.map(({ modelId }) => ({ modelId })),
        ...added.map((model) => ({ ...model, configurationSource: 'discovered' as const })),
      ],
      modelId: firstAdded.modelId,
      skipConnectionTest: true,
      saveAndUse: false,
    });
    if (!result.success)
      throw new Error(result.status?.lastErrorMessage ?? 'Could not save refreshed models.');
    return added.length;
  }

  async update(input: AuraUpdateProviderInput): Promise<void> {
    await this.port.updateUserModelProvider(input);
  }

  async remove(providerId: string): Promise<void> {
    await this.port.deleteUserModelProvider(providerId);
  }

  test(providerId: string, modelId?: string): Promise<AuraProviderTestResult> {
    return modelId
      ? this.port.testUserModel(providerId, modelId)
      : this.port.testUserModelProvider(providerId);
  }
}

function normalizeCodexOAuthProvider(status: AuraCodexOAuthStatus): AuraProviderView {
  return {
    providerId: status.providerId,
    name: 'ChatGPT (Codex)',
    kind: 'codex-oauth',
    active: false,
    enabled: true,
    readOnly: true,
    hasApiKey: false,
    models: [],
    status: {
      state: status.state,
      ...(status.error ? { lastErrorMessage: status.error } : {}),
    },
  };
}

function normalizeCustomProvider(provider: AuraRuntimeProviderView): AuraProviderView {
  const apiFormat = isModelProviderApiFormat(provider.apiFormat) ? provider.apiFormat : undefined;
  return {
    providerId: provider.providerId,
    name: provider.name?.trim() || provider.providerId,
    kind: 'custom',
    // A disabled provider is never "in use": Runtime drops it from the model
    // roster (`enabledCustomProviders`) and BYOK resolution refuses it, so a
    // leftover `selected` model must not render as the active source.
    active: Boolean(
      provider.enabled !== false &&
      provider.models?.some((model) => 'selected' in model && model.selected),
    ),
    enabled: provider.enabled !== false,
    readOnly: provider.kind === 'oauth',
    ...(provider.configRevision ? { configRevision: provider.configRevision } : {}),
    ...(provider.automaticModels ? { automaticModels: true } : {}),
    ...(apiFormat ? { apiFormat } : {}),
    ...(provider.baseUrl ? { baseUrl: provider.baseUrl } : {}),
    hasApiKey: Boolean(provider.hasApiKey),
    ...(provider.maskedApiKey ? { maskedApiKey: provider.maskedApiKey } : {}),
    ...(provider.apiKeys && provider.apiKeys.length > 1
      ? {
          apiKeys: provider.apiKeys.map((key) => ({
            id: key.id,
            ...(key.name ? { name: key.name } : {}),
            masked: key.masked,
            enabled: key.enabled,
            ...(key.rest ? { rest: { reason: key.rest.reason, until: key.rest.until } } : {}),
          })),
        }
      : {}),
    models: (provider.models ?? []).map((model) => ({
      modelId: model.modelId,
      ...(model.displayName ? { displayName: model.displayName } : {}),
      ...(model.selected !== undefined ? { selected: model.selected } : {}),
      ...(model.contextLimit !== undefined ? { contextLimit: model.contextLimit } : {}),
      ...(model.maxOutputTokens !== undefined ? { maxOutputTokens: model.maxOutputTokens } : {}),
      ...(model.status ? { status: model.status } : {}),
    })),
    ...(provider.status ? { status: provider.status } : {}),
  };
}

export type {
  AuraCreateProviderInput,
  AuraDiscoverProviderModelsInput,
  AuraProviderRuntimePort,
  AuraProviderSnapshot,
  AuraUpdateProviderInput,
} from './contract.js';
