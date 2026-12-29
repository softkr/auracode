import { getRuntimeLocaleLanguage } from '@mavis/shared/runtime-i18n';

import { COMPOSER_COPY, type ComposerCopyKey } from './copy.en.js';
import { KO_COMPOSER_COPY } from './copy.ko.js';

function resolveComposerLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return 'en';
  }
}

export function composerText(key: ComposerCopyKey, locale = resolveComposerLocale()): string {
  return getRuntimeLocaleLanguage(locale) === 'ko'
    ? KO_COMPOSER_COPY[key]
    : COMPOSER_COPY[key];
}
