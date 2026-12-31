export const AURA_CODE_PERMISSION_MODES = ['default', 'auto', 'bypassPermissions'] as const;

export type TuiPermissionMode = (typeof AURA_CODE_PERMISSION_MODES)[number] | 'off';

/**
 * What the terminal offers. `autonomous` is Full access plus automatic answers
 * to questions and Plans; the Runtime only ever sees the Full access half.
 */
export const TUI_PERMISSION_CHOICES = [...AURA_CODE_PERMISSION_MODES, 'autonomous'] as const;

export type TuiPermissionChoice = TuiPermissionMode | 'autonomous';

const PERMISSION_MODE_LABELS: Record<TuiPermissionChoice, string> = {
  default: 'Ask',
  auto: 'Auto',
  bypassPermissions: 'Full access',
  autonomous: 'Autonomous',
  off: 'Off',
};

const PERMISSION_MODE_COMPACT_LABELS: Record<TuiPermissionChoice, string> = {
  default: 'Ask',
  auto: 'Auto',
  bypassPermissions: 'Full',
  autonomous: 'Autonomous',
  off: 'Off',
};

export function normalizeTuiPermissionMode(value: unknown): TuiPermissionMode | undefined {
  return AURA_CODE_PERMISSION_MODES.find((mode) => mode === value);
}

export function formatTuiPermissionMode(mode: TuiPermissionChoice): string {
  return PERMISSION_MODE_LABELS[mode];
}

export function formatTuiPermissionModeCompact(mode: TuiPermissionChoice): string {
  return PERMISSION_MODE_COMPACT_LABELS[mode];
}

export function isDangerousTuiPermissionMode(mode: TuiPermissionChoice): boolean {
  return mode === 'bypassPermissions' || mode === 'autonomous';
}

/** The shortcut never lands on `autonomous`: cycling back to Ask must not answer for the user. */
export function nextTuiPermissionMode(current: TuiPermissionChoice): TuiPermissionMode {
  if (current === 'off' || current === 'autonomous') return 'default';
  const currentIndex = AURA_CODE_PERMISSION_MODES.indexOf(current);
  return AURA_CODE_PERMISSION_MODES[
    (currentIndex + 1) % AURA_CODE_PERMISSION_MODES.length
  ] as TuiPermissionMode;
}
