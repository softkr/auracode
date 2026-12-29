import { describe, expect, it, vi } from 'vitest';

import {
  AURA_CODE_HEADLESS_PROVIDER_REQUIRED_MESSAGE,
  requireTuiAgentAccess,
  requireTuiInteractiveAgentAccess,
  tuiAccountNeedsProvider,
} from '../../src/application/provider-gate.js';

describe('model provider gate', () => {
  it('allows an Agent Run when a provider is ready', async () => {
    const account = { status: 'ready' as const, warnings: [] };
    const getAccountStatus = vi.fn(async () => account);

    await expect(requireTuiAgentAccess({ getAccountStatus }, 'session-1')).resolves.toBe(account);
    expect(getAccountStatus).toHaveBeenCalledWith('session-1', undefined);
    expect(tuiAccountNeedsProvider(account)).toBe(false);
  });

  it('rejects an Agent Run without a provider and names the command that fixes it', async () => {
    const account = { status: 'needs-provider' as const, warnings: [] };
    const getAccountStatus = async () => account;

    await expect(requireTuiAgentAccess({ getAccountStatus })).rejects.toMatchObject({
      name: 'TuiProviderRequiredError',
      category: 'config',
      code: 'config.provider_required',
      retryable: false,
      message: AURA_CODE_HEADLESS_PROVIDER_REQUIRED_MESSAGE,
      account,
    });
    const onAccount = vi.fn();
    await expect(
      requireTuiInteractiveAgentAccess({ getAccountStatus }, undefined, onAccount),
    ).rejects.toThrow('Sign in with /login or add a provider with /model');
    expect(onAccount).toHaveBeenCalledWith(account);
  });
});
