/**
 * AskUser model-visible reminder: the `<ask-user-policy>` declaration.
 *
 * It is injected into the Turn's user-message prefix and therefore persists
 * in conversation history; every later request re-sends it. So instead of
 * re-injecting each Turn, the host passes the runtime-owned text of earlier user
 * messages and we inject only when history does not already carry it. This also self-heals after summary compaction (`llm_checkpoint`), which
 * drops the injected block, and after process restarts, which would reset any
 * in-memory Turn counter.
 *
 * Detection matches the complete runtime-rendered block text, never a tag-name
 * substring: a user quoting `<ask-user-policy>` in chat must not be mistaken for
 * a runtime declaration. The host narrows the scanned text further to the
 * runtime-owned prefix of each user message.
 *
 * Pure module: no IO, no logging. Every decision carries a stable reason code so
 * the host can log why a block was (not) injected.
 */

/**
 * `goal-skip` is the `skip` setting inside an active Goal: there a question
 * waits up to 60 seconds and then the runtime selects the recommended options,
 * so the plain `skip` text ("never waits ... returns immediately") would be
 * wrong. It is its own declared state, so switching between a Goal and
 * ordinary skip injects the matching text.
 */
export type AskUserReminderPolicy = 'auto' | 'block' | 'skip' | 'goal-skip';

/**
 * `block` / `skip` / `auto`: texts confirmed by the user on 2026-09-24.
 * `goal-skip`: added 2026-10-22 when Goal questions began waiting up to 60 s
 * instead of returning at once. Keep every text verbatim; changing a single
 * character makes previously injected declarations undetectable and triggers
 * one re-injection per affected session.
 */
const ASK_USER_POLICY_BODIES: Readonly<Record<AskUserReminderPolicy, string>> = {
  block:
    "User setting: every ask_user question in this context waits for the user's reply, and the async parameter is ignored. Each question pauses the task until the user responds, so ask only when you cannot proceed without the answer.",
  skip: 'User setting: ask_user never waits for a reply in this context, and the async parameter is ignored. Each call returns immediately; if the user answers, the answer arrives later as a new message.',
  auto: 'User setting: ask_user follows the async parameter again. Earlier ask-user-policy notes in this conversation no longer apply.',
  'goal-skip':
    "User setting: in Goal mode each ask_user question waits up to 60 seconds for the user's reply, and the async parameter is ignored. If the user does not answer in time, the recommended option of each question (or its first option) is selected automatically and returned to you, marked as not confirmed by the user.",
};

const ASK_USER_POLICIES: readonly AskUserReminderPolicy[] = ['block', 'skip', 'auto', 'goal-skip'];

/** Render the `<ask-user-policy>` declaration for one effective policy. */
export function buildAskUserPolicyBlock(policy: AskUserReminderPolicy): string {
  return ['<ask-user-policy>', ASK_USER_POLICY_BODIES[policy], '</ask-user-policy>'].join('\n');
}

/**
 * Latest runtime-rendered policy declaration in chronological `texts`, or
 * undefined when history carries none (never declared, or compacted away).
 */
export function findLatestAskUserPolicyDeclaration(
  texts: readonly string[],
): AskUserReminderPolicy | undefined {
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const text = texts[index] ?? '';
    let latest: { readonly policy: AskUserReminderPolicy; readonly offset: number } | undefined;
    for (const policy of ASK_USER_POLICIES) {
      const offset = text.lastIndexOf(buildAskUserPolicyBlock(policy));
      if (offset >= 0 && (!latest || offset > latest.offset)) latest = { policy, offset };
    }
    if (latest) return latest.policy;
  }
  return undefined;
}

export type AskUserPolicyReminderReason =
  | 'no-ask-user-tool'
  | 'already-declared'
  | 'auto-without-declaration'
  | 'first-declaration'
  | 'policy-changed'
  | 'restore-auto';

export interface AskUserReminderDecision {
  /** Complete `<system-reminder>` block, or undefined when nothing is injected. */
  readonly reminder?: string;
  readonly policy: {
    readonly injected: boolean;
    readonly reason: AskUserPolicyReminderReason;
    readonly effective: AskUserReminderPolicy;
    readonly declared?: AskUserReminderPolicy;
  };
}

/**
 * Decide the AskUser reminder for one Turn start.
 *
 * Policy declaration: inject only when the effective policy differs from the
 * latest declaration in history. AUTO with no declaration stays silent (AUTO is
 * what the tool description already describes); switching back to AUTO after a
 * block/skip/goal-skip declaration injects the restore note, otherwise the
 * stale "async is ignored" note would keep misleading the model. Injected for
 * every model because it states a user setting, not model-specific coaching.
 */
export function decideAskUserReminders(input: {
  readonly effectivePolicy: AskUserReminderPolicy;
  readonly hasAskUserTool: boolean;
  /** Runtime-owned text of earlier user messages, oldest first. */
  readonly historyTexts: readonly string[];
}): AskUserReminderDecision {
  const effective = input.effectivePolicy;
  if (!input.hasAskUserTool) {
    return {
      policy: { injected: false, reason: 'no-ask-user-tool', effective },
    };
  }
  const declared = findLatestAskUserPolicyDeclaration(input.historyTexts);
  const policyReason = policyDecisionReason(effective, declared);
  const injectPolicy =
    policyReason === 'first-declaration' ||
    policyReason === 'policy-changed' ||
    policyReason === 'restore-auto';
  return {
    ...(injectPolicy
      ? {
          reminder: [
            '<system-reminder>',
            buildAskUserPolicyBlock(effective),
            '</system-reminder>',
          ].join('\n'),
        }
      : {}),
    policy: {
      injected: injectPolicy,
      reason: policyReason,
      effective,
      ...(declared ? { declared } : {}),
    },
  };
}

function policyDecisionReason(
  effective: AskUserReminderPolicy,
  declared: AskUserReminderPolicy | undefined,
): AskUserPolicyReminderReason {
  if (declared === effective) return 'already-declared';
  if (declared === undefined) {
    return effective === 'auto' ? 'auto-without-declaration' : 'first-declaration';
  }
  return effective === 'auto' ? 'restore-auto' : 'policy-changed';
}
