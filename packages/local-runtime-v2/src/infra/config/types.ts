import type { AsrConfig, Config, ModelConfig, ProviderAuthMode } from '@mavis/config';

type LocalModelLimit = Partial<NonNullable<ModelConfig['limit']>>;
type LocalModelModalities = Partial<NonNullable<ModelConfig['modalities']>>;
type LocalModelCapabilities = Partial<{
  support_image: boolean;
  support_video: boolean;
  support_files_api: boolean;
  /** Legacy local config alias; normalized once at the model-ref boundary. */
  use_file_api: boolean;
  files_api_upload_endpoint: string;
  files_api_ref_scheme: string;
  files_api_file_id_ttl_sec: number;
  max_image_bytes_inline: number | string;
  max_video_bytes_inline: number | string;
  max_request_body_bytes: number | string;
  max_attachments_count: number | string;
}>;

interface LocalProviderOptions {
  apiKey?: string;
  baseURL?: string;
  authMode?: ProviderAuthMode;
  headers?: Record<string, string>;
  [key: string]: unknown;
}

export interface LocalModelConfig extends Omit<
  Partial<ModelConfig>,
  'limit' | 'modalities' | 'capabilities'
> {
  reasoning?: boolean;
  capabilities?: LocalModelCapabilities;
  limit?: LocalModelLimit;
  modalities?: LocalModelModalities;
}

export interface LocalProviderConfig {
  api?: string;
  name?: string;
  options?: LocalProviderOptions;
  models?: Record<string, LocalModelConfig>;
  catalogModels?: Record<string, LocalModelConfig>;
  model_order?: string[];
  defaultFlashModel?: string;
}

/** @internal Exported only for focused tests. */
export type LocalModelsConfig = Record<string, LocalProviderConfig>;

/**
 * BYOK: user-created external provider (mirrors `CustomProviderConfig` in @mavis/config).
 * @internal Exported only for focused tests.
 */
export interface LocalCustomProviderConfig extends LocalProviderConfig {
  name?: string;
  kind?: string;
  /** Legacy adapter metadata. User saves remove it from custom providers. */
  npm?: string;
  enabled?: boolean;
  /** Set on load, never saved: `models` came from the catalog because the config lists none. */
  automaticModels?: boolean;
}

/** @internal Exported only for focused tests. */
export type LocalCustomProvidersConfig = Record<string, LocalCustomProviderConfig>;
type LocalBetaConfig = Partial<Config['beta']>;

export interface LocalRuntimeConfig {
  provider: LocalModelsConfig;
  /** BYOK trees — read-only here; written only via the ModelProvider API. */
  custom_provider?: LocalCustomProvidersConfig;
  defaultModel?: string;
  defaultModelVariant?: string;
  permissionMode?: 'default' | 'acceptEdits' | 'bypassPermissions' | 'auto' | 'off';
  /** Permission policy rollout; omitted local views inherit the config default. */
  permission?: Partial<Config['permission']>;
  skipWindowsHardSafetyChecks?: Config['skipWindowsHardSafetyChecks'];
  skipParentDeathGuard?: Config['skipParentDeathGuard'];
  /** Test-only startup recovery fault; ignored by production builds. */
  startupRecoveryFault?: Config['startupRecoveryFault'];
  dataDir: string;
  /**
   * Directory that startup seeds bundled builtin skills into. Defaults to
   * `<dataDir>/.builtin-skills` when unset (mirrors daemon `config.builtinSkillsDir`).
   */
  builtinSkillsDir?: string;
  beta?: LocalBetaConfig;
  /** `beta.ptc` as written in config.yaml, absent when the user never chose. */
  explicitPtc?: boolean;
  /** The host's PTC default in place of the build default; see `PtcConfigView`. */
  ptcSurfaceDefault?: boolean;
  agents?: Config['agents'];
  skills?: Config['skills'];
  asr?: Partial<AsrConfig>;
  review?: Config['review'];
  worktreeRefreshBeforeCreate?: boolean;
  worktreeAutoCleanupEnabled?: boolean;
  worktreeKeepCount?: number;
  /** Read-only projection. Sandbox writes use the dedicated transaction endpoint. */
  sandbox?: Config['sandbox'];
  askUser?: Config['askUser'];
  promptConfig?: Config['promptConfig'];
  runawayGuard?: Config['runawayGuard'];
  promptSuggestion?: Config['promptSuggestion'];
  nextStepBox?: Config['nextStepBox'];
  /** Settings > Storage smart cleanup switch; absent means on. */
  smartCleanup?: Config['smartCleanup'];

  advisor?: Config['advisor'];
  toolResultCompaction?: Config['toolResultCompaction'];
  /** Retention periods for post-ready storage cleanup; invalid values skip their policy. */
  storageRetention?: Config['storageRetention'];
  /** Context-compaction model, mode and checkpoint request shape from config.yaml. */
  compaction?: Config['compaction'];
  mcp?: {
    nativeToolAllowlist?: string[];
  };
  mcpToolSearch?: {
    enabled?: boolean;
    modelWhitelist?: string[];
    thresholdPct?: number;
    minDeferCount?: number;
    topKDefault?: number;
    topKMax?: number;
    systemHint?: boolean;
    maxSchemaTextLen?: number;
    catalog?: boolean;
    catalogBudgetTokens?: number;
    exactSelect?: boolean;
    directCall?: boolean;
    deferBudgetTokens?: number;
    carryAcrossCompaction?: boolean;
  };
  memory?: {
    legacyRecallDisabledAgents?: Record<string, boolean>;
    enabled?: boolean;
    proactive?: boolean;
    /** V2가 넘겨받은 뒤 이전 기억은 실행 중 사용에서 빠진다. 프로필은 사용자가 직접 관리한다. */
    v2?: { enabled?: boolean; writeEnabled?: boolean; recallEnabled?: boolean };
  };
  hooks?: {
    enabled?: boolean;
  };
  browser?: Config['browser'] & {
    profile?: string;
  };
  channelBridge?: {
    lanes?: Record<
      string,
      {
        maxConcurrent?: number;
      }
    >;
  };
  /**
   * Not a setting: the fallbacks `@mavis/config` recorded while parsing the
   * `goal` tree. Out-of-range values clamp to a safe default instead of
   * failing config load, so this is the only trace a mistyped `goal` key
   * leaves. Empty when the tree parsed clean.
   */
  goalWarnings?: readonly string[];
}
