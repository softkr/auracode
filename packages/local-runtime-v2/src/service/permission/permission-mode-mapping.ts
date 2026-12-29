const PERMISSION_MODE_OPTIONS = [
  {
    value: 'default',
    labelI18n: { ko: '확인 요청', en: 'Ask for approval' },
    descriptionI18n: {
      ko: '권한이 필요할 때 확인을 요청합니다',
      en: 'Ask for confirmation when permission is required',
    },
  },
  {
    value: 'auto',
    labelI18n: { ko: '스마트 승인', en: 'Smart authorization' },
    descriptionI18n: {
      ko: 'AI가 작업의 안전성을 판단해 위험도가 높을 때만 묻습니다',
      en: 'AI evaluates risk, only asks on high-risk ops',
    },
  },
  {
    value: 'bypassPermissions',
    labelI18n: { ko: '항상 허용', en: 'Full access' },
    descriptionI18n: {
      ko: '모든 권한 검사를 건너뛰고 승인을 묻지 않습니다',
      en: 'Skip all permission checks, no confirmation',
    },
  },
  {
    value: 'acceptEdits',
    labelI18n: { ko: '편집 허용', en: 'Accept Edits' },
    descriptionI18n: {
      ko: '읽기와 쓰기는 허용하고 명령은 차단합니다',
      en: 'Allow read & write, block commands',
    },
  },
  {
    value: 'off',
    labelI18n: { ko: '권한 검사 끄기', en: 'Disable Permission Checks' },
    descriptionI18n: {
      ko: '권한 검사 절차를 끕니다. 내부용이나 무인 실행 환경에서만 사용하세요',
      en: 'Disable the permission-check pipeline for internal or unattended scenarios',
    },
  },
] as const;

export type LocalPermissionModeString = (typeof PERMISSION_MODE_OPTIONS)[number]['value'];

const VALID_PERMISSION_MODES = new Set<string>(PERMISSION_MODE_OPTIONS.map((item) => item.value));

export function isLocalPermissionModeString(value: unknown): value is LocalPermissionModeString {
  return typeof value === 'string' && VALID_PERMISSION_MODES.has(value);
}

export function normalizePermissionModeConfigBody(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const mode = body.permissionMode;
  if (!isLocalPermissionModeString(mode)) return body;
  return {
    ...body,
    permissionMode: mode,
  };
}

const EXPOSED_PERMISSION_MODE_VALUES = new Set(['default', 'auto', 'bypassPermissions']);

export type PermissionModeOptionLocale = 'ko' | 'en';

function resolvePermissionModeOptionLocale(): PermissionModeOptionLocale {
  const fromDesktop = process.env.NEXT_PUBLIC_LOCALE || process.env.MAVIS_ELECTRON_LOCALE;
  return normalizePermissionModeOptionLocale(
    fromDesktop || Intl.DateTimeFormat().resolvedOptions().locale || process.env.LANG,
  );
}

function normalizePermissionModeOptionLocale(
  locale: string | undefined,
): PermissionModeOptionLocale {
  const normalized = locale?.trim().toLowerCase().replace('_', '-');
  return normalized?.startsWith('ko') ? 'ko' : 'en';
}

export function buildPermissionModeOptionsResponse(
  locale: PermissionModeOptionLocale = resolvePermissionModeOptionLocale(),
): Array<{
  value: string;
  label_i18n: string;
  description_i18n: string;
}> {
  return PERMISSION_MODE_OPTIONS.filter((item) =>
    EXPOSED_PERMISSION_MODE_VALUES.has(item.value),
  ).map((item) => ({
    value: item.value,
    label_i18n: item.labelI18n[locale],
    description_i18n: item.descriptionI18n[locale],
  }));
}
