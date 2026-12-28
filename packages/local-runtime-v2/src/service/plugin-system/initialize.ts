import type { AgentHostTurnCapabilityLifecycle } from "../turn-system/index.js";

import type { MiniAppPluginPublicationCapability } from "../miniapp/index.js";
import type {
  InitializedPluginService,
  PluginServiceCompatibility,
} from "./contracts.js";
import { createPluginMcpAuthPort, PluginMcpCredentials } from "./mcp/oauth.js";
import { PluginMcpRuntime } from "./mcp/runtime.js";
import { GithubPluginImporter } from "./plugin/import/github-plugin-importer.js";
import { PluginDesktopFacade } from "./plugin/runtime/desktop-facade.js";
import { SqlitePluginRepository } from "./plugin/runtime/repository.js";
import { PluginSystem } from "./plugin-system.js";

/** Assembles the Desktop Plugin service over narrow v1 compatibility ports. */
export function initializePluginService(
  compatibility: PluginServiceCompatibility,
  turnCapabilities: Pick<AgentHostTurnCapabilityLifecycle, "attach">,
  onPluginDeactivated?: (pluginName: string) => void,
): InitializedPluginService & MiniAppPluginPublicationCapability {
  const metricTags = {
    incr: (name: string, tags?: Record<string, string>) =>
      compatibility.metrics.counter(name, 1, tags ?? {}),
    latency: (
      name: string,
      durationMs: number,
      tags?: Record<string, string>,
    ) => compatibility.metrics.histogram(name, durationMs, tags ?? {}),
    gauge: (name: string, value: number, tags?: Record<string, string>) =>
      compatibility.metrics.gauge(name, value, tags ?? {}),
  };
  const mcpCredentials = compatibility.mcpOAuth
    ? new PluginMcpCredentials({
        service: compatibility.mcpOAuth,
        ...(compatibility.publishAuthRequired
          ? { publishAuthRequired: compatibility.publishAuthRequired }
          : {}),
        logger: compatibility.logger,
      })
    : undefined;
  const createPluginMcpRuntime = () =>
    new PluginMcpRuntime({
      names: compatibility.mcp.getRuntimeNameRegistry(),
      ...(mcpCredentials ? { auth: mcpCredentials } : {}),
      logger: {
        info: (message, fields) =>
          compatibility.logger.info(fields ?? {}, message),
        warn: (message, fields) =>
          compatibility.logger.warn(fields ?? {}, message),
        error: (message, fields) =>
          compatibility.logger.error(fields ?? {}, message),
      },
      metrics: metricTags,
    });
  const pluginMcpRuntime = createPluginMcpRuntime();
  const repository = new SqlitePluginRepository(compatibility.database);
  const githubImporter = new GithubPluginImporter({
    dataDir: compatibility.dataDir,
    fetchImpl: compatibility.fetchImpl,
  });
  const system = new PluginSystem({
    mcpNames: compatibility.mcp.getRuntimeNameRegistry(),
    forbiddenPluginNames: compatibility.configGetter?.().plugins?.forbidden,
    ...(compatibility.configGetter?.().plugins?.onlyOfficial ? { onlyOfficialPlugins: true } : {}),
    ...(mcpCredentials ? { mcpCredentials } : {}),
    dataDir: compatibility.dataDir,
    repository,
    listReservations: compatibility.listReservations,
    mcpRuntime: pluginMcpRuntime,
    mcpRuntimeFactory: createPluginMcpRuntime,
    githubImporter,
    metrics: metricTags,
    ...(onPluginDeactivated ? { onPluginDeactivated } : {}),
  });
  const unsubscribeMcpChanges = compatibility.mcp.onDidChangeServers(() =>
    system.markReservationsDirty(),
  );
  const unsubscribeSkillChanges =
    compatibility.skill.onDidChangeRuntimeSkills?.(() =>
      system.markReservationsDirty(),
    ) ?? (() => undefined);
  system.attachPublicationPort(turnCapabilities.attach(system));
  const plugin = new PluginDesktopFacade({
    system,
    githubImporter,
    metrics: metricTags,
  });
  let readyPromise: Promise<void> | undefined;
  let closePromise: Promise<void> | undefined;

  return {
    plugin,
    mcp: compatibility.mcp,
    mcpAuthPort: createPluginMcpAuthPort({
      get currentSnapshot() {
        return system.currentSnapshot;
      },
      waitUntilReady: () => system.waitUntilReady(),
      probeMcpServer: (serverName) => system.probeMcpServer(serverName),
      rediscoverMcpServers: (serverNames) => system.rediscoverMcpServers(serverNames),
    }),
    skill: compatibility.skill,
    attachMiniAppPublication: (input) =>
      system.miniAppPublication.attach(input),
    listAcceptedMiniApps: () =>
      system.miniAppPublication.listAcceptedMiniApps(),
    isAcceptedMiniAppRunning: (pluginId) =>
      system.miniAppPublication.isAcceptedMiniAppRunning(pluginId),
    listAvailableMiniApps: () =>
      system.miniAppPublication.listAvailableMiniApps(),
    activateMiniApp: (input) => system.miniAppPublication.activate(input),
    initializeWorkspaceMiniApp: (input) =>
      system.miniAppPublication.initializeWorkspace(input),
    publishWorkspaceMiniApp: (input) =>
      system.miniAppPublication.publishWorkspace(input),
    restartMiniApp: (input) => system.miniAppPublication.restart(input),
    stopMiniApp: (input) => system.miniAppPublication.stop(input),
    verifyMiniAppCandidate: (candidate) =>
      system.miniAppPublication.verifyCandidate(candidate),
    materializeMiniAppRuntimePackage: (input) =>
      system.miniAppPublication.materializeRuntimePackage(input),
    enabledHookPluginNames: () =>
      new Set(
        (system.currentSnapshot.turnCapabilities.hooks ?? []).map(
          (handler) => handler.pluginName,
        ),
      ),
    ready: () => {
      readyPromise ??= system.initialize();
      return readyPromise;
    },
    close: () => {
      closePromise ??= (async () => {
        unsubscribeMcpChanges();
        unsubscribeSkillChanges();
        await system.dispose();
      })();
      return closePromise;
    },
  };
}

/** Standalone Skill and ordinary MCP names reserve the namespace before Plugin snapshots are built. */
export function createPluginNameReservations(
  skill: PluginServiceCompatibility["skill"],
  mcp: PluginServiceCompatibility["mcp"],
): PluginServiceCompatibility["listReservations"] {
  return async () => {
    const [skills, servers] = await Promise.all([
      skill.listRuntimeSkills(),
      mcp.listServers(),
    ]);
    return {
      skillNames: skills.skills.map((entry) => entry.name),
      mcpServerNames: servers.flatMap((server) =>
        server["enabled"] !== false && typeof server["name"] === "string"
          ? [server["name"]]
          : [],
      ),
      toolNames: [],
    };
  };
}
