import { randomBytes } from 'node:crypto';
import fs, { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import yaml from 'js-yaml';
import lockfile from 'proper-lockfile';

import { isAdvisorContextWindow, isModelKey, type DefaultAdvisorConfig } from './advisor-config.js';
import { getConfig, getConfigPath, resetConfig, type Config } from './config.js';
import { serializeConfigPreservingComments } from './comment-preserving-config-write.js';

const LOCAL_CONFIG_FILE_MODE = 0o600;
const DANGEROUS_CONFIG_PATH_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);

export interface LocalByokConfigDraft {
  custom_provider?: Record<string, unknown>;
  defaultModel?: string;
  defaultModelVariant?: string;
}

export interface LocalModelSelectionWriteInput {
  readonly modelKey: string;
  readonly variant?: string;
  readonly thinking?: { readonly effort?: string };
  readonly contextLimit?: number;
}

/** Remove one legacy `provider.*` entry after its OAuth config moved to `custom_provider`. */
export async function removeLocalProviderConfig(
  providerId: string,
): Promise<{ readonly config: Config }> {
  const normalized = providerId.trim();
  if (!normalized || normalized.includes('.') || DANGEROUS_CONFIG_PATH_SEGMENTS.has(normalized)) {
    throw new LocalModelProviderConfigValidationError('Invalid provider id');
  }
  return withLockedConfig(async (raw) => {
    if (isPlainRecord(raw.provider)) delete raw.provider[normalized];
    return { write: true, value: undefined };
  }).then(({ config }) => ({ config }));
}

/** A write the caller can fix by sending a valid value; the stored config is unchanged. */
export class LocalModelProviderConfigValidationError extends Error {
  override name = 'LocalModelProviderConfigValidationError';
}

class LocalModelProviderConfigWriteError extends Error {
  override name = 'LocalModelProviderConfigWriteError';

  constructor() {
    super('Local runtime failed to update config file');
  }
}

/**
 * Lock-protected write path for the secret-bearing BYOK tree. The generic
 * config update API deliberately cannot reach it.
 */
export async function updateLocalByokConfig(
  mutate: (draft: LocalByokConfigDraft, currentConfig: Config) => void | Promise<void>,
  beforeCommit?: () => void,
): Promise<{ readonly config: Config }> {
  const { config } = await withLockedConfig(async (raw, currentConfig) => {
    const draft: LocalByokConfigDraft = {
      custom_provider: withoutEmptyEntries(
        isPlainRecord(raw.custom_provider) ? raw.custom_provider : undefined,
      ),
      defaultModel: typeof raw.defaultModel === 'string' ? raw.defaultModel : undefined,
      defaultModelVariant:
        typeof raw.defaultModelVariant === 'string' ? raw.defaultModelVariant : undefined,
    };
    await mutate(draft, currentConfig);
    if (draft.custom_provider === undefined) {
      delete raw.custom_provider;
    } else {
      if (!isPlainRecord(draft.custom_provider)) {
        throw new LocalModelProviderConfigValidationError(
          'Invalid BYOK config subtree "custom_provider"',
        );
      }
      assertSafeConfigRecord(draft.custom_provider);
      raw.custom_provider = draft.custom_provider;
    }
    if (raw.defaultModel !== draft.defaultModel) {
      delete raw.defaultModelThinking;
      delete raw.defaultModelContextWindow;
    }
    setOptionalString(raw, 'defaultModel', draft.defaultModel);
    setOptionalString(raw, 'defaultModelVariant', draft.defaultModelVariant);
    return { write: true, value: undefined };
  }, beforeCommit);
  return { config };
}

/** Atomically persist the default model and its optional variant. */
export async function updateLocalModelSelection(
  input: LocalModelSelectionWriteInput,
): Promise<{ readonly config: Config }> {
  const modelKey = input.modelKey.trim();
  if (!modelKey) {
    throw new LocalModelProviderConfigValidationError('Default model must not be empty');
  }
  if (
    input.contextLimit !== undefined &&
    (!Number.isSafeInteger(input.contextLimit) ||
      input.contextLimit <= 0 ||
      input.contextLimit > 2_147_483_647)
  )
    throw new LocalModelProviderConfigValidationError('Invalid default context');
  if (
    input.thinking?.effort !== undefined &&
    (typeof input.thinking.effort !== 'string' || !input.thinking.effort.trim())
  )
    throw new LocalModelProviderConfigValidationError('Invalid default effort');
  return withLockedConfig(async (raw) => {
    raw.defaultModel = modelKey;
    if (input.contextLimit === undefined) delete raw.defaultModelContextWindow;
    else raw.defaultModelContextWindow = input.contextLimit;
    if (input.thinking?.effort === undefined) delete raw.defaultModelThinking;
    else raw.defaultModelThinking = { effort: input.thinking.effort };
    if (input.variant === undefined) delete raw.defaultModelVariant;
    else raw.defaultModelVariant = input.variant;
    return { write: true, value: undefined };
  }).then(({ config }) => ({ config }));
}

interface LocalCompactionModelWriteInput {
  readonly model?: string;
  /** `defaultModelVariant` form; `''` is meaningful. */
  readonly variant?: string;
  readonly thinking?: { readonly effort: string };
}

/**
 * Atomically replace the context-compaction model selection as one group: `model`,
 * `modelVariant` and `modelThinking`. An absent `model` clears all three, which is what the
 * settings row's Auto option writes; a model replaces the whole group, so a level the input
 * leaves out is removed rather than kept from the previous model. The other `compaction`
 * fields are left exactly as the user configured them.
 */
export async function updateLocalCompactionModel(
  input: LocalCompactionModelWriteInput,
): Promise<{ readonly config: Config }> {
  const model = input.model?.trim() || undefined;
  if (model !== undefined && !isModelKey(model))
    throw new LocalModelProviderConfigValidationError('Invalid compaction model');
  if (input.variant !== undefined && typeof input.variant !== 'string')
    throw new LocalModelProviderConfigValidationError('Invalid compaction model variant');
  const effort = input.thinking?.effort;
  if (input.thinking !== undefined && (typeof effort !== 'string' || !effort.trim()))
    throw new LocalModelProviderConfigValidationError('Invalid compaction model effort');
  return withLockedConfig(async (raw) => {
    const current = raw.compaction;
    const compaction: Record<string, unknown> =
      current !== null && typeof current === 'object' && !Array.isArray(current)
        ? { ...(current as Record<string, unknown>) }
        : {};
    delete compaction.model;
    delete compaction.modelVariant;
    delete compaction.modelThinking;
    if (model !== undefined) {
      compaction.model = model;
      if (input.variant !== undefined) compaction.modelVariant = input.variant;
      if (effort !== undefined) compaction.modelThinking = { effort: effort.trim() };
    }
    raw.compaction = compaction;
    return { write: true, value: undefined };
  }).then(({ config }) => ({ config }));
}

/** Atomically replace the new-conversation advisor selection. */
export async function updateLocalAdvisorSelection(
  input: DefaultAdvisorConfig,
): Promise<{ readonly config: Config }> {
  if (typeof input.enabled !== 'boolean') {
    throw new LocalModelProviderConfigValidationError('Invalid default advisor');
  }
  const model = input.model?.trim();
  if (model !== undefined && !isModelKey(model))
    throw new LocalModelProviderConfigValidationError('Invalid default advisor model');
  if (input.contextWindow !== undefined && !isAdvisorContextWindow(input.contextWindow))
    throw new LocalModelProviderConfigValidationError('Invalid default advisor context');
  const effort = input.thinking?.effort;
  if (input.thinking !== undefined && (typeof effort !== 'string' || !effort.trim()))
    throw new LocalModelProviderConfigValidationError('Invalid default advisor effort');
  return withLockedConfig(async (raw) => {
    raw.defaultAdvisor = {
      enabled: input.enabled,
      ...(model === undefined ? {} : { model }),
      ...(effort === undefined ? {} : { thinking: { effort } }),
      ...(input.contextWindow === undefined ? {} : { contextWindow: input.contextWindow }),
    };
    return { write: true, value: undefined };
  }).then(({ config }) => ({ config }));
}

async function withLockedConfig<T>(
  operation: (
    raw: Record<string, unknown>,
    currentConfig: Config,
  ) => Promise<{ readonly write: boolean; readonly value: T }>,
  beforeCommit?: () => void,
): Promise<{ readonly config: Config; readonly value: T }> {
  const configPath = getConfigPath();
  let release: (() => Promise<void>) | undefined;
  try {
    await fs.promises.mkdir(dirname(configPath), { recursive: true });
    await fs.promises.writeFile(configPath, '', { flag: 'a', mode: LOCAL_CONFIG_FILE_MODE });
    await fs.promises.chmod(configPath, LOCAL_CONFIG_FILE_MODE);
    release = await lockfile.lock(configPath, {
      stale: 10_000,
      retries: { retries: 20, factor: 1, minTimeout: 5, maxTimeout: 25 },
    });
    const previousRaw = readLocalRawConfig(configPath);
    const previous = structuredClone(previousRaw);
    resetConfig();
    const outcome = await operation(previous, getConfig());
    if (outcome.write) {
      assertSafeConfigRecord(previous);
      await atomicWriteFile(
        configPath,
        serializeConfigPreservingComments(readFileSync(configPath, 'utf-8'), previousRaw, previous),
        beforeCommit,
      );
      resetConfig();
    }
    return { config: getConfig(), value: outcome.value };
  } catch (error) {
    if (
      error instanceof LocalModelProviderConfigValidationError ||
      error instanceof LocalModelProviderConfigWriteError
    ) {
      throw error;
    }
    throw new LocalModelProviderConfigWriteError();
  } finally {
    await release?.().catch(() => undefined);
  }
}

async function atomicWriteFile(
  filePath: string,
  content: string,
  beforeCommit?: () => void,
): Promise<void> {
  const tmpPath = join(dirname(filePath), `.config-tmp-${randomBytes(6).toString('hex')}`);
  let created = false;
  try {
    const mode = LOCAL_CONFIG_FILE_MODE;
    const temporary = await fs.promises.open(tmpPath, 'wx', mode);
    created = true;
    try {
      await temporary.writeFile(content, 'utf-8');
      await temporary.chmod(mode);
    } finally {
      await temporary.close();
    }
    // Last synchronous admission before dispatching the atomic pointer replacement.
    beforeCommit?.();
    await fs.promises.rename(tmpPath, filePath);
  } catch {
    if (created) await fs.promises.unlink(tmpPath).catch(() => undefined);
    throw new LocalModelProviderConfigWriteError();
  }
}

function readLocalRawConfig(configPath: string): Record<string, unknown> {
  // Callers create missing files before locking. A read failure must abort the
  // update rather than turn an existing configuration into an empty document.
  const source = fs.readFileSync(configPath, 'utf-8');
  let parsed: unknown;
  try {
    parsed = yaml.load(source);
  } catch {
    // YAML errors include source snippets, which may contain credentials.
    throw new LocalModelProviderConfigValidationError('Invalid config.yaml: unable to parse YAML');
  }
  if (parsed == null) return {};
  if (!isPlainRecord(parsed) || Object.getPrototypeOf(parsed) !== Object.prototype) {
    throw new LocalModelProviderConfigValidationError(
      'Invalid config.yaml: expected a YAML mapping',
    );
  }
  return parsed;
}

function withoutEmptyEntries(
  subtree: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!subtree) return undefined;
  return Object.fromEntries(Object.entries(subtree).filter(([, value]) => isPlainRecord(value)));
}

function setOptionalString(
  raw: Record<string, unknown>,
  key: 'defaultModel' | 'defaultModelVariant',
  value: string | undefined,
): void {
  if (value === undefined) delete raw[key];
  else raw[key] = value;
}

function assertSafeConfigRecord(record: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(record)) {
    if (!key || DANGEROUS_CONFIG_PATH_SEGMENTS.has(key)) {
      throw new LocalModelProviderConfigValidationError(
        `Local runtime cannot update config field segment "${key}"`,
      );
    }
    if (isPlainRecord(value)) assertSafeConfigRecord(value);
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
