/**
 * A PluginId addresses one Plugin as `<name>@<marketplace>`. `local` is the only
 * marketplace; names exposed to the model (Skill prefixes and MCP names) keep using
 * the Plugin's manifest name.
 */
export const LOCAL_PLUGIN_MARKETPLACE = 'local';

export interface PluginId {
  readonly name: string;
  readonly marketplace: string;
}

export interface PluginSelector {
  readonly name: string;
  /** Absent for a bare Plugin name. */
  readonly marketplace?: string;
}

export function formatPluginId(id: PluginId): string {
  return `${id.name}@${id.marketplace}`;
}

/**
 * Splits `<name>@<marketplace>` at the last `@`. A value without a non-empty name
 * and marketplace on both sides of that `@` is a bare name.
 */
export function parsePluginSelector(value: string): PluginSelector {
  const trimmed = value.trim();
  const at = trimmed.lastIndexOf('@');
  if (at <= 0 || at === trimmed.length - 1) return { name: trimmed };
  return { name: trimmed.slice(0, at), marketplace: trimmed.slice(at + 1) };
}

/** Equality key: Plugin names compare like installed names do (trimmed, NFKC, case-insensitive). */
export function pluginIdKey(id: PluginId): string {
  return `${id.name.trim().normalize('NFKC').toLocaleLowerCase('en-US')}@${id.marketplace}`;
}

export function samePluginId(left: PluginId, right: PluginId): boolean {
  return pluginIdKey(left) === pluginIdKey(right);
}
