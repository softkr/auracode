import { getDataDir, withCatalogModels, type CustomProviderConfig } from '@mavis/config';

import { AuraProviderApplication } from '../provider/application.js';
import type { AuraProviderApiFormat, AuraProviderSnapshot } from '../provider/contract.js';
import { prepareTuiDataDir } from '../runtime/data-dir.js';
import { createTuiRuntime, shutdownTuiRuntime } from '../runtime/lifecycle.js';
import { formatTuiActionFailure } from '../user-facing-failure.js';

export type AuraProviderCliRequest =
  | { readonly action: 'list'; readonly json?: boolean }
  | {
      readonly action: 'add';
      readonly name: string;
      readonly baseUrl: string;
      readonly apiFormat?: AuraProviderApiFormat;
      readonly models: readonly string[];
      readonly contextLimit?: number;
      readonly outputLimit?: number;
      readonly supportImage?: boolean;
      readonly apiKeyEnv?: string;
      readonly saveAndUse?: boolean;
    }
  | { readonly action: 'remove'; readonly providerId: string; readonly confirmed: boolean }
  | {
      readonly action: 'test';
      readonly providerId: string;
      readonly modelId?: string;
      readonly json?: boolean;
    };

interface AuraProviderCommandContext {
  readonly application: AuraProviderApplication;
  readonly dataDir: string;
  shutdown(): Promise<void>;
}

export interface RunAuraProviderCommandOptions {
  readonly version: string;
  readonly request: AuraProviderCliRequest;
  readonly environment?: Readonly<Record<string, string | undefined>>;
  readonly workspaceDir?: string;
  readonly lane?: string;
  readonly createContext?: (lane?: string) => Promise<AuraProviderCommandContext>;
}

export async function runAuraProviderCommand(
  options: RunAuraProviderCommandOptions,
): Promise<string> {
  const context = options.createContext
    ? await options.createContext(options.lane)
    : await createProviderCommandContext(options.version, options.workspaceDir, options.lane);
  try {
    const { request } = options;
    if (request.action === 'list') {
      return formatSnapshot(await context.application.snapshot(), Boolean(request.json));
    }
    if (request.action === 'add') {
      const envName = request.apiKeyEnv?.trim() || 'AURA_PROVIDER_API_KEY';
      const apiKey = (options.environment ?? process.env)[envName]?.trim();
      if (!apiKey) {
        throw new Error(
          `Provider API key is missing. Set ${envName} or pass --api-key-env <name>.`,
        );
      }
      const known = request.models.length
        ? undefined
        : withCatalogModels<CustomProviderConfig>({ added: { options: { baseURL: request.baseUrl } } }, getDataDir())
            ?.added;
      const modelId = request.models[0] ?? Object.keys(known?.models ?? {})[0];
      if (!modelId) {
        throw new Error('No models are known for this URL. Pass at least one --model <id>.');
      }
      if (known && (request.contextLimit ?? request.outputLimit ?? request.supportImage)) {
        throw new Error('Limits and --support-image need at least one --model <id>.');
      }
      const input = {
        name: request.name,
        baseUrl: request.baseUrl,
        apiKey,
        apiFormat:
          request.apiFormat ??
          (known?.api as AuraProviderApiFormat | undefined) ??
          'anthropic-messages',
        models: known ? undefined : request.models.map((id) => ({
          modelId: id,
          ...(request.supportImage ? { capabilities: { support_image: true } } : {}),
          ...(request.contextLimit !== undefined || request.outputLimit !== undefined
            ? {
                limit: {
                  ...(request.contextLimit !== undefined ? { context: request.contextLimit } : {}),
                  ...(request.outputLimit !== undefined ? { output: request.outputLimit } : {}),
                },
              }
            : {}),
        })),
      };
      if (request.saveAndUse) {
        const result = await context.application.saveCandidate({
          ...input,
          modelId,
          saveAndUse: true,
        });
        if (!result.success) {
          throw new Error(
            formatTuiActionFailure(
              result.status?.lastErrorMessage ?? result.status?.state ?? 'Connection unavailable',
              {
                summary: 'Provider connection test failed. Nothing was saved or selected.',
                nextStep:
                  'Check the URL, API key, and first model ID, then retry; omit --use to save without testing.',
              },
            ),
          );
        }
        return `Provider added and selected: ${request.name}`;
      }
      await context.application.create(input);
      return `Provider added: ${request.name}`;
    }
    if (request.action === 'remove') {
      if (!request.confirmed) {
        throw new Error('Refusing to remove a provider without --yes.');
      }
      await context.application.remove(request.providerId);
      return `Provider removed: ${request.providerId}`;
    }
    const result = await context.application.test(request.providerId, request.modelId);
    if (request.json) return JSON.stringify(result, null, 2);
    return result.success
      ? `Provider available: ${request.providerId}${request.modelId ? `/${request.modelId}` : ''}`
      : formatTuiActionFailure(result.status.lastErrorMessage ?? result.status.state, {
          summary: 'Provider test failed.',
          nextStep: 'Check the URL, API key, and model ID, then retry.',
        });
  } finally {
    await context.shutdown();
  }
}

async function createProviderCommandContext(
  version: string,
  workspaceDir = process.cwd(),
  lane?: string,
): Promise<AuraProviderCommandContext> {
  const dataDir = await prepareTuiDataDir();
  const runtime = await createTuiRuntime({
    dataDir,
    workspaceDir,
    version,
    surface: 'headless',
    ...(lane ? { lane } : {}),
  });
  return {
    application: new AuraProviderApplication(runtime.adapter),
    dataDir,
    shutdown: async () => {
      await shutdownTuiRuntime(runtime);
    },
  };
}

function formatSnapshot(snapshot: AuraProviderSnapshot, json: boolean): string {
  if (json) return JSON.stringify(snapshot, null, 2);
  if (snapshot.providers.length === 0) {
    return 'No model provider is configured. Run `aura provider add`.';
  }
  const lines = snapshot.providers.map((provider) => {
    const state = provider.active ? 'active' : provider.enabled ? 'enabled' : 'disabled';
    const credential =
      provider.apiKeys && provider.apiKeys.length > 1
        ? `${provider.apiKeys.length} API keys`
        : provider.hasApiKey
          ? (provider.maskedApiKey ?? 'key saved')
          : 'no key';
    return `${provider.active ? '*' : ' '} ${provider.providerId}\t${state}\t${credential}`;
  });
  return lines.join('\n');
}
