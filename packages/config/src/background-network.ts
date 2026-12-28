/**
 * True when automatic background network checks (such as background
 * model-catalog refreshes) are disabled by `AURA_OFFLINE`.
 */
export function isBackgroundNetworkDisabled(
  environment: NodeJS.ProcessEnv = process.env,
): boolean {
  return /^(?:1|true|yes|on)$/iu.test(environment.AURA_OFFLINE?.trim() ?? '');
}
