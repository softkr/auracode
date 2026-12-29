import type { ConfigIssue } from './config.js';

export type ConfigIssueLanguage = 'ko' | 'en';

/** A whole-file fallback that failed closed also limits plugins; say so. */
function withPluginsNote(issue: ConfigIssue, ko: boolean, line: string): string {
  if (!issue.failClosed) return line;
  return ko
    ? `${line}. 플러그인 비활성화 목록을 읽을 수 없어 이번에는 플러그인을 불러오지 않습니다`
    : `${line}; the plugin deny-list could not be read, so no plugins load this time`;
}

function describeFailClosed(issue: ConfigIssue, ko: boolean): string {
  switch (issue.section) {
    case 'plugins':
      return ko
        ? `plugins를 읽을 수 없어 이번에는 플러그인을 불러오지 않습니다: ${issue.message}`
        : `plugins could not be read, so no plugins are loaded this time: ${issue.message}`;
    case 'skillEvolve':
      return ko
        ? `skillEvolve 설정에 오류가 있어 이번에는 껐습니다: ${issue.message}`
        : `skillEvolve is invalid and is off this time: ${issue.message}`;
    default:
      return ko
        ? `${issue.section ?? '일부 설정'}에 오류가 있어 이번에는 사용하지 않습니다: ${issue.message}`
        : `${issue.section ?? 'A setting'} is invalid and is off this time: ${issue.message}`;
  }
}

/**
 * One user-facing line for a config.yaml problem. Desktop and the TUI share this
 * wording so both hosts tell the user the same thing; each adds its own framing.
 */
export function describeConfigIssue(issue: ConfigIssue, language: ConfigIssueLanguage): string {
  const ko = language === 'ko';
  switch (issue.kind) {
    case 'invalid_section':
      // Only what config resolution reported as applied: never claim a
      // stricter fallback by section name alone.
      if (issue.failClosed) return describeFailClosed(issue, ko);
      return ko
        ? `${issue.section ?? '일부 설정'}에 기본값을 적용했습니다: ${issue.message}`
        : `${issue.section ?? 'A setting'} was reset to its default: ${issue.message}`;
    case 'invalid_yaml': {
      const where = issue.line ? (ko ? `(${issue.line}행)` : ` (line ${issue.line})`) : '';
      return withPluginsNote(
        issue,
        ko,
        ko
          ? `파일이 올바른 YAML이 아니어서${where} 모든 설정에 기본값을 적용했습니다`
          : `The file is not valid YAML${where}; all settings use defaults`,
      );
    }
    case 'invalid_root':
      return withPluginsNote(
        issue,
        ko,
        ko
          ? '파일 최상위가 키-값 매핑이 아니어서 모든 설정에 기본값을 적용했습니다'
          : 'The file is not a key-value mapping; all settings use defaults',
      );
    case 'unreadable':
      return withPluginsNote(
        issue,
        ko,
        ko
          ? `파일을 읽을 수 없어${issue.code ? `(${issue.code})` : ''} 모든 설정에 기본값을 적용했습니다`
          : `The file could not be read${issue.code ? ` (${issue.code})` : ''}; all settings use defaults`,
      );
    case 'missing':
      if (issue.fileInUse) {
        return ko
          ? '파일이 삭제된 적이 있어 그 뒤에 새로 작성된 설정을 사용 중입니다. 삭제 전의 다른 설정(사용자 지정 모델, 기본 모델 등)은 다시 구성해야 할 수 있습니다'
          : 'The file was deleted and the one written afterwards is in use; other settings it held before, such as custom models, may need to be set up again';
      }
      return ko
        ? '파일이 삭제되어 설정(사용자 지정 모델, 기본 모델 등)이 사라졌습니다. 다시 구성하세요'
        : 'The file was deleted; the settings it held, such as custom models, are lost and need to be set up again';
    case 'empty':
      return ko
        ? '파일이 비어 있어 모든 설정에 기본값을 적용했습니다'
        : 'The file is empty; all settings use defaults';
  }
}

/** The one place that lists which kinds mean config.yaml's settings were lost. */
const LOST_SETTINGS_KINDS = ['missing', 'empty'] as const;
type LostSettingsKind = (typeof LOST_SETTINGS_KINDS)[number];

function isLostSettingsIssue(
  issue: ConfigIssue,
): issue is ConfigIssue & { kind: LostSettingsKind } {
  return (LOST_SETTINGS_KINDS as readonly string[]).includes(issue.kind);
}

/** The lost-settings issues a host acknowledges once it has shown them. */
export function configIssuesLostKinds(
  issues: readonly ConfigIssue[],
): Partial<Record<LostSettingsKind, true>> {
  const kinds: Partial<Record<LostSettingsKind, true>> = {};
  for (const issue of issues) if (isLostSettingsIssue(issue)) kinds[issue.kind] = true;
  return kinds;
}

/**
 * Whether config.yaml's content is gone and defaults are in use. A lost file
 * whose replacement is in use (`fileInUse`) is the one exception.
 */
export function configIssuesLostFile(issues: readonly ConfigIssue[]): boolean {
  return issues.some((issue) => isLostSettingsIssue(issue) && !issue.fileInUse);
}

/**
 * The full notice both hosts show: Desktop puts it in a dialog, the TUI in a
 * transcript warning. Only the bullet and layout differ between them.
 */
export function describeConfigNotice(
  issues: readonly ConfigIssue[],
  language: ConfigIssueLanguage,
  configPath: string,
): { title: string; summary: string; lines: string[]; footer: string } {
  const ko = language === 'ko';
  const lost = configIssuesLostFile(issues);
  const replaced = !lost && configIssuesLostKinds(issues).missing === true;
  return {
    title: ko ? '설정 파일 오류' : 'Configuration problem',
    summary: replaced
      ? ko
        ? 'config.yaml이 삭제된 적이 있어 Aura Code가 그 뒤에 새로 작성된 설정을 사용 중입니다.'
        : 'config.yaml was deleted earlier; Aura Code uses the file written afterwards.'
      : lost
        ? ko
          ? 'config.yaml의 설정이 사라져 Aura Code를 기본값으로 시작했습니다.'
          : 'Settings in config.yaml were lost. Aura Code started with defaults.'
        : ko
          ? 'config.yaml에 사용할 수 없는 설정이 있어 Aura Code가 해당 설정에 기본값을 적용해 시작했습니다(원본 파일은 수정하지 않았습니다).'
          : 'Some settings in config.yaml could not be used. Aura Code started with defaults for them (the file was not changed).',
    lines: issues.map((issue) => describeConfigIssue(issue, language)),
    footer:
      lost || replaced
        ? ko
          ? `${configPath} 또는 설정에서 다시 구성할 수 있습니다.`
          : `Set them up again in ${configPath} or in Settings.`
        : ko
          ? `${configPath}을(를) 수정해 저장한 뒤 다시 시작하면 적용됩니다.`
          : `Fix ${configPath}, save it, and restart to apply it.`,
  };
}
