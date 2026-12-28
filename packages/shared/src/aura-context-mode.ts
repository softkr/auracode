export const AURA_CONTEXT_MODES = ['standard', 'lightweight'] as const;
export type AuraContextMode = (typeof AURA_CONTEXT_MODES)[number];

/**
 * Immutable marker for an explicitly created lightweight root Session.
 *
 * Purpose is already persisted with Sessions and intentionally does not flow
 * into child Sessions, which have their own task/side-session purpose.
 */
export const LIGHTWEIGHT_SESSION_PURPOSE = 'context-mode:lightweight';
