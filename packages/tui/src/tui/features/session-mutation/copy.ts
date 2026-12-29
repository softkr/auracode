import { getRuntimeLocaleLanguage } from '@mavis/shared/runtime-i18n';

import {
  SESSION_HISTORY_COPY,
  SESSION_MUTATION_COPY,
  type SessionHistoryCopyKey,
  type SessionMutationCopyKey,
} from './copy.en.js';
import { KO_SESSION_HISTORY_COPY, KO_SESSION_MUTATION_COPY } from './copy.ko.js';

export type { SessionHistoryCopyKey } from './copy.en.js';

export function sessionMutationLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return 'en';
  }
}

function isKoreanLocale(locale: string): boolean {
  return getRuntimeLocaleLanguage(locale) === 'ko';
}

export function sessionHistoryText(
  key: SessionHistoryCopyKey,
  locale = sessionMutationLocale(),
): string {
  return isKoreanLocale(locale) ? KO_SESSION_HISTORY_COPY[key] : SESSION_HISTORY_COPY[key];
}

export function sessionMutationText(
  key: SessionMutationCopyKey,
  locale = sessionMutationLocale(),
): string {
  return isKoreanLocale(locale) ? KO_SESSION_MUTATION_COPY[key] : SESSION_MUTATION_COPY[key];
}

export function sessionMutationTemplate(
  key: SessionMutationCopyKey,
  values: Readonly<Record<string, string | number>>,
  locale = sessionMutationLocale(),
): string {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    sessionMutationText(key, locale),
  );
}
