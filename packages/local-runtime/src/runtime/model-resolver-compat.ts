import type { Api, Model } from '@earendil-works/pi-ai';

export function resolveLocalModelCompatibility(input: {
  forceAdaptiveThinking: boolean;
  completionsThinkingCompat?: Model<Api>['compat'];
}): Model<Api>['compat'] | undefined {
  const compat: Model<Api>['compat'] = {
    ...(input.forceAdaptiveThinking ? { forceAdaptiveThinking: true } : {}),
    ...(input.completionsThinkingCompat ?? {}),
  };
  return Object.keys(compat).length > 0 ? compat : undefined;
}
