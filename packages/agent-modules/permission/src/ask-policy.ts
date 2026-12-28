/**
 * Ask-policy for the permission decision flow.
 *
 *   PermissionMode (UI / config wire)  ──modeToAskPolicy──▶  AskForApproval
 *
 * `AskForApproval` is the internal policy the facade branches on.
 */

import type { PermissionMode } from './types.js';

// ===========================================================================
// AskForApproval — when do we interrupt the human
// ===========================================================================

/**
 * The user-facing permission policies, expressed as wire strings.
 *
 * Mapping to the UI mode selector:
 * - 'on-request'     → Ask (PermissionMode 'default' and 'auto'): whatever the local rules cannot
 *                      decide is asked, never allowed
 * - 'never'          → Always allow (PermissionMode 'bypassPermissions' / 'off')
 * - 'deny'           → Do not ask; deny unless preauthorized (PermissionMode 'dontAsk')
 */
export type AskForApproval = 'on-request' | 'never' | 'deny';

/**
 * Adapter: `PermissionMode` (UI / config wire) → `AskForApproval` (internal
 * decision policy). The facade translates once near the top of its check so the
 * rest of the flow never branches on PermissionMode directly.
 */
export function modeToAskPolicy(mode: PermissionMode): AskForApproval {
  switch (mode) {
    case 'bypassPermissions':
    case 'off':
      return 'never';
    case 'dontAsk':
      return 'deny';
    case 'default':
    case 'auto':
    case 'acceptEdits':
      // acceptEdits is an alias for default + pre-seeded edit/write allow rules;
      // the alias seeding runs at startup, the runtime treats the mode as default.
      return 'on-request';
    default: {
      // exhaustiveness guard
      const _exhaustive: never = mode;
      void _exhaustive;
      return 'on-request';
    }
  }
}
