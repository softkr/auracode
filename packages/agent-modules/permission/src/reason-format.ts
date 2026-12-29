/**
 * Localized DecisionReason formatter — produces the human-readable `reason`
 * strings emitted at the wire by `LocalPermissionFacade`.
 *
 * Templates are keyed by `'en' | 'ko'`. Default mode (no LLM) and auto mode
 * (with LLM prefix) MUST go through the same table so the two pipelines stay
 * in sync. When adding a new DecisionReason variant, add its template here
 * too — missing keys surface as a TypeScript error.
 */

import type { UserLocaleHint } from './locale-detect.js';
import type {
  PermissionBehavior,
  PermissionMode,
  PermissionRule,
  PermissionRuleSource,
  DecisionReason,
  SubcommandResult,
} from './types.js';

export type Lang = 'en' | 'ko';

export function localeOrDefault(locale: UserLocaleHint): Lang {
  return locale === 'ko' ? 'ko' : 'en';
}

const ACTION_LABEL: Record<Lang, Record<PermissionBehavior, string>> = {
  en: { allow: 'Allowed', ask: 'Needs confirmation', deny: 'Blocked' },
  ko: { allow: '허용됨', ask: '확인 필요', deny: '거부됨' },
};

const BEHAVIOR_LABEL: Record<Lang, Record<PermissionBehavior, string>> = {
  en: { allow: 'allow', ask: 'ask', deny: 'deny' },
  ko: { allow: '허용', ask: '확인', deny: '거부' },
};

const SOURCE_LABEL: Record<Lang, Record<PermissionRuleSource, string>> = {
  en: { global: 'global', agent: 'agent', session: 'session' },
  ko: { global: '전역', agent: 'agent', session: '세션' },
};

const MODE_OFF_REASON: Record<Lang, string> = {
  en: 'Allowed: permission mode is off; permission review was skipped.',
  ko: '허용됨: 권한 모드가 off라서 권한 검토를 건너뛰었습니다.',
};

const MODE_BYPASS_REASON: Record<Lang, string> = {
  en: 'Allowed: permission mode is bypassPermissions and no bypass-immune safety rule matched.',
  ko: '허용됨: 권한 모드가 bypassPermissions이고, 필수 보안 규칙에 해당하지 않습니다.',
};

function formatMode(lang: Lang, mode: PermissionMode): string {
  return lang === 'ko' ? `허용됨: 권한 모드 ${mode}에서 허용합니다.` : `Allowed by permission mode: ${mode}.`;
}

function formatWorkingDirectoryReason(
  behavior: PermissionBehavior | undefined,
  fsPath: string,
  lang: Lang,
): string {
  if (behavior === 'allow') {
    return lang === 'ko'
      ? `허용됨: 승인된 읽기/쓰기 범위 안의 파일 경로입니다. 경로: ${fsPath}`
      : `Allowed: filesystem path is within an approved read/write boundary. Path: ${fsPath}`;
  }
  if (behavior === 'ask') {
    return lang === 'ko'
      ? `확인 필요: 작업 공간 또는 허용 경로 밖의 파일 경로입니다. 경로: ${fsPath}`
      : `Needs confirmation: filesystem path is outside the workspace or configured allow paths. Path: ${fsPath}`;
  }
  return lang === 'ko'
    ? `거부됨: 작업 공간 또는 허용 경로 밖의 파일 경로입니다. 경로: ${fsPath}`
    : `Blocked: filesystem path is outside the workspace or configured allow paths. Path: ${fsPath}`;
}

function formatInternalWhitelistReason(fsPath: string, lang: Lang): string {
  return lang === 'ko'
    ? `허용됨: Aura가 내부에서 관리하는 경로입니다. 경로: ${fsPath}`
    : `Allowed: internal Aura-managed path. Path: ${fsPath}`;
}

function formatSessionOwnedReadablePathReason(fsPath: string, lang: Lang): string {
  return lang === 'ko'
    ? `허용됨: 현재 세션이 소유한 런타임 산출물 경로입니다. 경로: ${fsPath}`
    : `Allowed: runtime artifact path owned by the current session. Path: ${fsPath}`;
}

function formatTrustedExactWriteReason(fsPath: string, lang: Lang): string {
  return lang === 'ko'
    ? `허용됨: 현재 턴에서 이 경로에 쓰는 것이 승인되었습니다. 경로: ${fsPath}`
    : `Allowed: the current turn allows writing the exact path. Path: ${fsPath}`;
}

function formatTempDirectoryReason(fsPath: string, lang: Lang): string {
  return lang === 'ko'
    ? `허용됨: 임시 디렉터리 안의 파일 경로입니다. 경로: ${fsPath}`
    : `Allowed: filesystem path is inside a temporary directory. Path: ${fsPath}`;
}

const SANDBOX_REASON: Record<Lang, string> = {
  en: 'Allowed: path is covered by the sandbox allow-list.',
  ko: '허용됨: sandbox 허용 목록에 있는 경로입니다.',
};

function formatPathValidationReason(error: string, lang: Lang): string {
  return lang === 'ko'
    ? `거부됨: 파일 경로가 올바르지 않습니다. ${error}`
    : `Blocked: invalid filesystem path. ${error}`;
}

function formatDangerousRemovalReason(fsPath: string, lang: Lang): string {
  return lang === 'ko'
    ? `거부됨: 위험한 삭제 대상입니다. 경로: ${fsPath}`
    : `Blocked: dangerous removal target. Path: ${fsPath}`;
}

function formatRmRewriteReason(rewrittenCommand: string, lang: Lang): string {
  return lang === 'ko'
    ? `허용됨: 복구할 수 있도록 rm 명령을 mavis-trash로 바꿨습니다. 원래 명령: ${rewrittenCommand}`
    : `Allowed: rm command was rewritten to mavis-trash for recoverable deletion. Original command: ${rewrittenCommand}`;
}

const UNKNOWN_REASON: Record<Lang, string> = {
  en: 'Unknown reason',
  ko: '알 수 없는 이유',
};

const EMPTY_BASH_REASON: Record<Lang, string> = {
  en: 'Allowed: empty bash command.',
  ko: '허용됨: 빈 bash 명령입니다.',
};

function formatSubcommandSummary(
  prefix: string,
  command: string,
  detail: string,
  lang: Lang,
): string {
  return lang === 'ko'
    ? `${prefix}: bash 하위 명령 "${command}"의 판정입니다. ${detail}`
    : `${prefix}: bash subcommand decision for "${command}". ${detail}`;
}

function formatRuleDecisionReason(rule: PermissionRule, lang: Lang): string {
  const behavior = rule.ruleBehavior;
  const action = ACTION_LABEL[lang][behavior];
  const source = SOURCE_LABEL[lang][rule.source];
  const behaviorWord = BEHAVIOR_LABEL[lang][behavior];
  const scope = rule.ruleValue.ruleContent
    ? `${rule.ruleValue.toolName}(${rule.ruleValue.ruleContent})`
    : rule.ruleValue.toolName;
  return lang === 'ko'
    ? `${action}: ${source} ${behaviorWord} 권한 규칙에 해당합니다. 적용 범위: ${scope}.`
    : `${action}: matched ${source} ${behaviorWord} permission rule for ${scope}.`;
}

function formatSafetyDecisionReason(
  description: string,
  behavior: PermissionBehavior | undefined,
  lang: Lang,
): string {
  if (
    /^(<system-reminder|Allowed|Blocked|Needs confirmation|Auto classifier|LLM classifier|No LLM client|⚠️|허용됨|거부됨|확인 필요|⚠️ )/.test(
      description,
    )
  ) {
    return description;
  }
  if (behavior === 'allow') {
    return lang === 'ko' ? `허용됨: ${description}` : `Allowed: ${description}`;
  }
  if (behavior === 'deny') {
    return lang === 'ko' ? `거부됨: ${description}` : `Blocked: ${description}`;
  }
  return lang === 'ko' ? `확인 필요: ${description}` : `Needs confirmation: ${description}`;
}

function formatSubcommandDecisionReason(
  reasons: Map<string, SubcommandResult>,
  lang: Lang = 'en',
): string {
  if (reasons.size === 0) return EMPTY_BASH_REASON[lang];
  const priority: Record<PermissionBehavior, number> = { deny: 0, ask: 1, allow: 2 };
  const entries = [...reasons.entries()].sort(
    ([, a], [, b]) => priority[a.behavior] - priority[b.behavior],
  );
  const first = entries[0];
  if (!first) return EMPTY_BASH_REASON[lang];
  const [command, result] = first;
  const detail = formatDecisionReason(result.reason, result.behavior, lang);
  const prefix = ACTION_LABEL[lang][result.behavior];
  return formatSubcommandSummary(prefix, command, detail, lang);
}

/**
 * Render a `DecisionReason` (or bare `PermissionRule`) into a user-facing
 * string.
 */
export function formatDecisionReason(
  reason: PermissionRule | DecisionReason,
  behavior?: PermissionBehavior,
  locale: UserLocaleHint | Lang = 'en',
): string {
  const lang = localeOrDefault(locale as UserLocaleHint);
  if ('type' in reason) {
    switch (reason.type) {
      case 'rule':
        return formatRuleDecisionReason(reason.rule, lang);
      case 'safetyCheck':
        return formatSafetyDecisionReason(reason.description, behavior, lang);
      case 'mode':
        if (reason.mode === 'off') {
          return MODE_OFF_REASON[lang];
        }
        if (reason.mode === 'bypassPermissions') {
          return MODE_BYPASS_REASON[lang];
        }
        return formatMode(lang, reason.mode);
      case 'workingDirectory':
        return formatWorkingDirectoryReason(behavior, reason.path, lang);
      case 'internalWhitelist':
        return formatInternalWhitelistReason(reason.path, lang);
      case 'sessionOwnedReadablePath':
        return formatSessionOwnedReadablePathReason(reason.path, lang);
      case 'trustedExactWrite':
        return formatTrustedExactWriteReason(reason.path, lang);
      case 'tempDirectory':
        return formatTempDirectoryReason(reason.path, lang);
      case 'sandbox':
        return SANDBOX_REASON[lang];
      case 'pathValidation':
        return formatPathValidationReason(reason.error, lang);
      case 'dangerousRemoval':
        return formatDangerousRemovalReason(reason.path, lang);
      case 'subcommandResults':
        return formatSubcommandDecisionReason(reason.reasons, lang);
      case 'rmRewrite':
        return formatRmRewriteReason(reason.rewrittenCommand, lang);
      case 'recoverableDeleteRewrite':
        return formatRmRewriteReason(reason.targets.join(' '), lang);
      default:
        return UNKNOWN_REASON[lang];
    }
  }
  // Bare PermissionRule.
  return formatRuleDecisionReason(reason, lang);
}

// ---------------------------------------------------------------------------
// Blocked-tool reason — the string handed to the LLM when a tool call is
// denied at `beforeToolCall`. The model reads this to decide how to recover
// (try another approach / explain to the user / drop a blocked rule), so the
// source is surfaced as a machine-readable tag.
// ---------------------------------------------------------------------------

/**
 * Where a tool-call denial originated. Surfaced to the LLM so it can tell a
 * user veto apart from a configured rule apart from a built-in safety wall.
 *
 *   - `user`          — the user rejected the call in the confirmation dialog
 *                       (includes auto-mode cloud `block` that was downgraded
 *                       to ask and then rejected).
 *   - `rule`          — matched a user-configured `deny` permission rule.
 *   - `safety`        — matched a built-in safety boundary (HARD final-deny,
 *                       dangerous removal, invalid path, …).
 *   - `safety-immune` — bypass-immune safety deny (UNC / network share,
 *                       `rm -rf /`, `rm -rf ~`). Cannot be relaxed by any mode.
 */
export type ToolDenialSource = 'user' | 'rule' | 'safety' | 'safety-immune';

export interface BlockedToolReasonInput {
  source: ToolDenialSource;
  toolName: string;
  /**
   * Already-localized decision reason for non-user denials — the engine /
   * facade output from {@link formatDecisionReason}. Rendered as the body.
   */
  detail?: string;
  /**
   * Already-localized reason the confirmation was raised in the first place
   * (original safety text), carried through on a `user`
   * denial so the model knows what the user vetoed.
   */
  trigger?: string;
}

/**
 * Render the LLM-facing denial string. The leading `[permission:denied
 * source=<source>]` tag is intentionally fixed English so the model (and log
 * greps) can parse the origin regardless of the user's locale; the trailing
 * body reuses the already-localized `detail` / `trigger` text verbatim.
 */
export function formatBlockedToolReason(input: BlockedToolReasonInput): string {
  const { source, toolName, detail, trigger } = input;
  const tag = `[permission:denied source=${source}]`;
  if (source === 'user') {
    const base = `${tag} User rejected the \`${toolName}\` call in the confirmation dialog.`;
    return trigger ? `${base} Trigger: ${trigger}` : base;
  }
  const body = detail && detail.trim().length > 0 ? detail : `\`${toolName}\` call was denied.`;
  return `${tag} ${body}`;
}
