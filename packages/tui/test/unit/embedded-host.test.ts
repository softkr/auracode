import { describe, expect, it } from 'vitest';
import { projectEmbeddedRuntimeConfig } from '../../src/runtime/embedded-host.js';
import { getDefaultLocalRuntimeConfig } from '@mavis/local-runtime-v2';

describe('projectEmbeddedRuntimeConfig', () => {
  const config = getDefaultLocalRuntimeConfig();
  const project = (codexOAuth: boolean) =>
    projectEmbeddedRuntimeConfig(
      { ...config, beta: { ...config.beta, codexOAuth } },
      { isInternalBuild: false },
    ).beta?.codexOAuth;

  it('offers ChatGPT sign-in in the public build unless the config turns it off', () => {
    expect(project(true)).toBe(true);
    expect(project(false)).toBe(false);
  });
});
