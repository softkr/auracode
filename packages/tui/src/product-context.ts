export const AURA_CODE_DEFAULT_AGENT_NAME = 'mavis';
/** Bunny 제품 Agent. 대화형 TUI는 --bunny 또는 AURA_TUI_DEFAULT_AGENT=bunny로 명시적으로 opt-in한다. */
export const BUNNY_TUI_AGENT_NAME = 'bunny';

export interface TuiProductContext {
  surface: 'cli' | 'tui' | 'headless';
  defaultAgentName: string;
}

export function createTuiProductContext(
  surface: TuiProductContext['surface'],
  overrides: Partial<Pick<TuiProductContext, 'defaultAgentName'>> = {},
): TuiProductContext {
  return {
    surface,
    defaultAgentName:
      overrides.defaultAgentName ??
      (surface === 'tui' ? readTuiDefaultAgentName() : AURA_CODE_DEFAULT_AGENT_NAME),
  };
}

function readTuiDefaultAgentName(): string {
  const value = process.env.AURA_TUI_DEFAULT_AGENT;
  if (value === undefined) return AURA_CODE_DEFAULT_AGENT_NAME;
  const agentName = value.trim();
  if (agentName !== AURA_CODE_DEFAULT_AGENT_NAME && agentName !== BUNNY_TUI_AGENT_NAME) {
    throw new Error('AURA_TUI_DEFAULT_AGENT must be mavis or bunny. Unset it to use the default.');
  }
  return agentName;
}
