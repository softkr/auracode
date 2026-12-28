import {
  ALL_DANGEROUS_COMMAND_PATTERNS,
  matchSecretReadForm,
} from './classifier/dangerous-patterns.js';
import type { DecisionReason } from './types.js';

/** Light risks a model may clear in `auto` mode; every other flagged shape stays with the user. */
const REVIEWABLE_RISK =
  /^(?:Contains (?:command substitution|backtick command substitution)|SOFT (?:interpreter-inline|permission-change):)/;

/**
 * The whole-command pre-scan owns these; it already told `| python3 -c` apart from `| bash`.
 * It does not look inside a substitution, so there they still count.
 */
const JUDGED_BY_PRE_SCAN =
  /^(?:SOFT remote-execution:|(?:curl |wget )?pipe(?:d)? to shell$|separator-then-shell-script$)/;

/**
 * Whether `auto` mode may let a model answer this ask instead of the user.
 *
 * `guarded` means the user has ask or deny rules for this tool. An ask reported
 * for a path or a `$(…)` can hide a command those rules name, so it is kept.
 */
export function isAutoReviewableAsk(input: {
  readonly reason: DecisionReason;
  readonly command?: string;
  readonly guarded: boolean;
}): boolean {
  if (!asksAreReviewable(input.reason, input.guarded)) return false;
  return input.command === undefined || !hidesUnreviewableCommand(input.command);
}

function asksAreReviewable(reason: DecisionReason, guarded: boolean): boolean {
  if (reason.type === 'workingDirectory') return !guarded;
  if (reason.type === 'safetyCheck') {
    if (reason.category === 'noMatchingPermissionRule') return true;
    return !guarded && reason.category === undefined && REVIEWABLE_RISK.test(reason.description);
  }
  if (reason.type !== 'subcommandResults') return false;
  const results = [...reason.reasons.values()];
  return (
    results.some((result) => result.behavior === 'ask') &&
    results.every(
      (result) =>
        result.behavior === 'allow' ||
        (result.behavior === 'ask' && asksAreReviewable(result.reason, guarded)),
    )
  );
}

/** Reads the whole text, also inside `$(…)`, quotes and backticks, where one reason can hide another. */
function hidesUnreviewableCommand(command: string): boolean {
  if (/[<>]\(|(?:^|[;&|\n(`])\s*(?:source|\.)\s/.test(command)) return true;
  const substitutes = /\$\(|`/.test(command);
  const texts = [
    command,
    command.replace(/["'\\]/g, ''),
    ...command.split(/[`'"();&|\n]/).map((part) => part.trim()),
  ];
  return texts.some(
    (text) =>
      matchSecretReadForm(text) !== undefined ||
      ALL_DANGEROUS_COMMAND_PATTERNS.some(
        ({ pattern, category }) =>
          !REVIEWABLE_RISK.test(category) &&
          (substitutes || !JUDGED_BY_PRE_SCAN.test(category)) &&
          pattern.test(text),
      ),
  );
}
