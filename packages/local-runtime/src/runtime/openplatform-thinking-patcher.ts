import type { Api, Model } from '@earendil-works/pi-ai';
import { ThinkingLevel, type IModelRef } from '@mavis/protocol';
import { parseProviderId } from '../config/model-key.js';
import { readSelectedThinkingEffort } from '../model-provider/model-selection.js';

export const OPENPLATFORM_THINKING_VARIANTS_CAPABILITY = 'openplatform_thinking_variants';

export interface OpenPlatformThinkingVariants {
  thinking?: Record<string, unknown>;
  'none-thinking'?: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cloneThinkingPayload(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined;
  return { ...value };
}

export function getOpenPlatformThinkingVariants(
  modelRef: IModelRef | undefined,
): OpenPlatformThinkingVariants | undefined {
  const capabilities = modelRef?.capabilities as Record<string, unknown> | undefined;
  const raw = capabilities?.[OPENPLATFORM_THINKING_VARIANTS_CAPABILITY];
  if (!isRecord(raw)) return undefined;
  const thinking = cloneThinkingPayload(raw.thinking);
  const noneThinking = cloneThinkingPayload(raw['none-thinking']);
  if (!thinking && !noneThinking) return undefined;
  return {
    ...(thinking ? { thinking } : {}),
    ...(noneThinking ? { 'none-thinking': noneThinking } : {}),
  };
}

export function hasOpenPlatformThinkingVariants(modelRef: IModelRef | undefined): boolean {
  return getOpenPlatformThinkingVariants(modelRef) !== undefined;
}

export function buildOpenPlatformThinkingPatcher(modelRef: IModelRef | undefined) {
  const level = modelRef?.thinking_level;
  const thinkingOn = level !== undefined && level !== ThinkingLevel.OFF;
  const variants = getOpenPlatformThinkingVariants(modelRef);
  const selectedEffort = readSelectedThinkingEffort(
    modelRef?.capabilities as Record<string, unknown> | undefined,
  );

  return function patchOpenPlatformThinking(
    payload: unknown,
    model: Model<Api>,
  ): unknown | undefined {
    if (!payload || typeof payload !== 'object') return undefined;
    const p = payload as Record<string, unknown>;

    if (!variants) return undefined;

    const thinking = thinkingOn ? variants.thinking : variants['none-thinking'];
    if (!thinking) return undefined;
    if (model.api !== 'anthropic-messages' || !Array.isArray(p.messages)) return undefined;
    p.thinking = { ...thinking };
    const configuredEffort = thinkingOn ? selectedEffort : undefined;
    const outputConfig = isRecord(p.output_config) ? { ...p.output_config } : {};
    const currentEffort = outputConfig.effort;
    const preserveProviderEffort =
      !configuredEffort &&
      parseProviderId(model.provider)?.source === 'custom_provider' &&
      typeof currentEffort === 'string' &&
      Object.values(model.thinkingLevelMap ?? {}).includes(currentEffort);
    if (configuredEffort) outputConfig.effort = configuredEffort;
    else if (!preserveProviderEffort) delete outputConfig.effort;
    if (Object.keys(outputConfig).length > 0) p.output_config = outputConfig;
    else delete p.output_config;
    return p;
  };
}
