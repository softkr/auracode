import { describe, expect, it } from "vitest";

import { LocalMcpPublicFacade } from "../../../src/service/mcp/tools/public-facade.js";

describe("LocalMcpPublicFacade", () => {
  it("filters by name and serializes only the public status projection", async () => {
    const facade = new LocalMcpPublicFacade({
      inspectProjectMcp: async () => ({
        path: "/repo/.mcp.json",
        digest: "test",
        approvalRequired: false,
        servers: [],
      }),
      getSessionMcpServers: () => undefined,
      configureSessionServers: async () => undefined,
      clearSessionServers: async () => undefined,
      listPublicServerStatuses: async () => [
        {
          name: "Search Tools",
          enabled: true,
          transport: "stdio",
          description: "Search automation",
          status: "available" as const,
          available: true,
        },
        {
          name: "database",
          enabled: true,
          transport: "http",
          status: "error" as const,
          available: false,
          error:
            "MCP server connection failed. Retry or check its configuration.",
        },
      ],
    });

    const result = await facade.listLocalMcpServers({ keyword: "SEARCH" });

    expect(result.servers).toEqual([
      {
        name: "Search Tools",
        enabled: true,
        transport: "stdio",
        description: "Search automation",
        configJson: '{"status":"available","available":true}',
      },
    ]);
    expect(JSON.stringify(result)).not.toMatch(
      /command|url|env|header|token|credential/iu,
    );
  });
});
