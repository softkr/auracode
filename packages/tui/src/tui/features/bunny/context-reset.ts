import { getRuntimeLocaleLanguage } from '@mavis/shared/runtime-i18n';

import type { TuiInspectionPort } from '../../../runtime/port.js';
import type { TuiCommandContribution, TuiCommandHandler } from '../../commands/catalog.js';

const BUNNY_CONTEXT_RESET_COPY = {
  commandDescription: 'Start a fresh conversation',
  divider: 'New chat',
  newHint: 'Type /new-bunny to start fresh with Bunny',
  writeFailed: 'Could not start fresh. Check your disk space, file permissions and whether a file is in use.',
} as const;

export type BunnyContextResetCopyKey = keyof typeof BUNNY_CONTEXT_RESET_COPY;

const KO_BUNNY_CONTEXT_RESET_COPY: Readonly<Record<BunnyContextResetCopyKey, string>> = {
  commandDescription: '새 대화를 시작합니다',
  divider: '새 대화',
  newHint: '/new-bunny를 입력해 새 대화를 시작하세요',
  writeFailed: '새 대화를 시작할 수 없습니다. 디스크 공간, 파일 권한, 사용 중인 파일이 있는지 확인하세요.',
};

function systemLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return 'en';
  }
}

/**
 * Every Bunny context reset string follows the system locale, like session history. The command
 * description is localized too, unlike other built-in commands: the spec fixes its Korean text.
 */
export function bunnyContextResetText(
  key: BunnyContextResetCopyKey,
  locale = systemLocale(),
): string {
  return getRuntimeLocaleLanguage(locale) === 'ko'
    ? KO_BUNNY_CONTEXT_RESET_COPY[key]
    : BUNNY_CONTEXT_RESET_COPY[key];
}

/** `requestCompaction` reason the runtime reads as a user context reset of Bunny's main conversation. */
const BUNNY_CONTEXT_RESET_REASON = 'bunny_user_reset';
/** Runtime error key: the reset could not write its files (disk full, no permission, file in use). */
const BUNNY_CONTEXT_RESET_WRITE_FAILED_KEY = 'local_bunny_reset_write_failed';

export interface TuiBunnyContextResetPort {
  /** Resolves once the runtime has restarted the context; rejects when the reset failed. */
  resetContext(sessionId: string): Promise<void>;
}

export class TuiBunnyContextResetError extends Error {
  constructor(readonly code: string | undefined) {
    super(code ?? 'Runtime rejected the context reset');
    this.name = 'TuiBunnyContextResetError';
  }
}

export function resolveTuiBunnyContextResetPort(
  runtime: Pick<TuiInspectionPort, 'requestCompaction'>,
  agentName: string,
): TuiBunnyContextResetPort {
  return {
    async resetContext(sessionId) {
      const result = await runtime.requestCompaction(
        sessionId,
        agentName,
        undefined,
        BUNNY_CONTEXT_RESET_REASON,
      );
      if (!result.success) throw new TuiBunnyContextResetError(result.code);
    },
  };
}

/** True when the runtime reported that the reset could not write its files. */
export function isBunnyContextResetWriteFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, key } = error as { code?: unknown; key?: unknown };
  return (
    code === BUNNY_CONTEXT_RESET_WRITE_FAILED_KEY || key === BUNNY_CONTEXT_RESET_WRITE_FAILED_KEY
  );
}

/**
 * `/new-bunny [message]`. Deliberately not `runAvailability: 'idle'`: the runtime stops a running
 * Turn itself, and a catalog command is never staged as steer or queue input.
 */
export function createTuiBunnyContextResetCommand(
  execute: TuiCommandHandler,
): TuiCommandContribution {
  return {
    id: 'bunny/command/new-bunny',
    source: {
      name: 'new-bunny',
      description: bunnyContextResetText('commandDescription'),
      category: 'Session',
      argumentHint: '[message]',
      visibleWhen: (context) => context.hasSession,
      unavailableReason: 'Open the Bunny conversation before restarting its context.',
    },
    execute,
  };
}
