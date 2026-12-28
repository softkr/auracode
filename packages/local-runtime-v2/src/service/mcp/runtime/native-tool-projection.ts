import { configuredMcpNameKey, type McpNameRegistry } from '@mavis/mcp';
import type {
  LocalMcpNativeToolInfo,
  LocalMcpServerConfig,
  LocalMcpToolInfo,
} from '../contracts.js';
import { inferTransport } from './config.js';

export function reserveConfiguredServerNames(
  registry: McpNameRegistry,
  servers: Readonly<Record<string, LocalMcpServerConfig>>,
  onError: (server: string, error: string) => void,
): ReadonlySet<string> {
  const invalid = new Set<string>();
  const assigned = registry.assignServers(
    Object.keys(servers).map((name) => ({ key: configuredMcpNameKey(name), name })),
  );
  for (const server of Object.keys(servers)) {
    const error = assigned.errors.get(configuredMcpNameKey(server));
    if (error) {
      onError(server, error);
      invalid.add(server);
    }
  }
  return invalid;
}

export function projectNativeTools(input: {
  server: string;
  config: LocalMcpServerConfig;
  rawTools: LocalMcpToolInfo[];
  registry: McpNameRegistry;
  onError: (error: string) => void;
}): LocalMcpNativeToolInfo[] {
  const { server, config, rawTools, registry } = input;
  const names = registry.assignTools(
    configuredMcpNameKey(server),
    rawTools.map((tool) => tool.name),
  );
  for (const error of names.errors.values()) input.onError(error);
  return rawTools.flatMap((tool) => {
    const nativeName = names.names.get(tool.name);
    return nativeName
      ? [
          {
            ...tool,
            server,
            toolName: tool.name,
            nativeName,
            transport: inferTransport(config),
            builtin: config.builtin === true,
            configured: config.configured !== false,
            source: config.builtin === true ? ('builtin' as const) : ('configured' as const),
          },
        ]
      : [];
  });
}
