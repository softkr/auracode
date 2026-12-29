import { TuiFailure } from '../failure.js';
import type {
  TuiAccountStatus,
  TuiAccountStatusOptions,
  TuiConfigurationPort,
} from '../runtime/port.js';

export const AURA_CODE_TUI_PROVIDER_REQUIRED_MESSAGE =
  'No model provider is configured. Sign in with /login or add a provider with /model, then retry.';

export const AURA_CODE_HEADLESS_PROVIDER_REQUIRED_MESSAGE =
  'No model provider is configured. Run `aura provider add`, then retry.';

type TuiProviderStatusPort = Pick<TuiConfigurationPort, 'getAccountStatus'>;

export class TuiProviderRequiredError extends TuiFailure {
  constructor(
    readonly account: TuiAccountStatus,
    message = AURA_CODE_HEADLESS_PROVIDER_REQUIRED_MESSAGE,
  ) {
    super('config', message, {
      code: 'config.provider_required',
      retryable: false,
    });
    this.name = 'TuiProviderRequiredError';
  }
}

export function tuiAccountNeedsProvider(account: TuiAccountStatus): boolean {
  return account.status === 'needs-provider';
}

export async function requireTuiAgentAccess(
  runtime: TuiProviderStatusPort,
  sessionId?: string,
  message = AURA_CODE_HEADLESS_PROVIDER_REQUIRED_MESSAGE,
  onAccount?: (account: TuiAccountStatus) => void,
  options?: TuiAccountStatusOptions,
): Promise<TuiAccountStatus> {
  const account = await runtime.getAccountStatus(sessionId, options);
  onAccount?.(account);
  if (tuiAccountNeedsProvider(account)) {
    throw new TuiProviderRequiredError(account, message);
  }
  return account;
}

export async function requireTuiInteractiveAgentAccess(
  runtime: Partial<TuiProviderStatusPort>,
  sessionId: string | undefined,
  onAccount: (account: TuiAccountStatus) => void,
): Promise<void> {
  const getAccountStatus = runtime.getAccountStatus;
  if (!getAccountStatus) return;
  await requireTuiAgentAccess(
    { getAccountStatus: getAccountStatus.bind(runtime) },
    sessionId,
    AURA_CODE_TUI_PROVIDER_REQUIRED_MESSAGE,
    onAccount,
  );
}
