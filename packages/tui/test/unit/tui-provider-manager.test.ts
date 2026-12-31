import { describe, expect, it, vi } from "vitest";
import { stripAnsi } from "../../src/tui/rendering/text.js";
import { TuiProviderManager } from "../../src/tui/features/provider/manager.js";
import type { AuraProviderSnapshot } from "../../src/provider/contract.js";

const snapshot: AuraProviderSnapshot = {
  providers: [
    {
      providerId: "openai-codex",
      name: "OpenAI Codex",
      kind: "codex-oauth",
      active: false,
      enabled: true,
      readOnly: true,
      hasApiKey: false,
      status: { state: "disconnected" },
      models: [],
    },
    {
      providerId: "custom_provider:openai",
      name: "OpenAI",
      configRevision: "rev-1",
      kind: "custom",
      active: false,
      enabled: true,
      readOnly: false,
      apiFormat: "openai-completions",
      baseUrl: "https://api.openai.com/v1",
      hasApiKey: true,
      maskedApiKey: "sk-****1234",
      models: [{ modelId: "gpt-4.1", displayName: "GPT-4.1" }],
    },
  ],
};

function createManager(
  overrides: Partial<ConstructorParameters<typeof TuiProviderManager>[0]> = {},
) {
  return new TuiProviderManager({
    snapshot,
    onRefresh: vi.fn(async () => snapshot),
    onTest: vi.fn(async () => ({
      success: true,
      status: { state: "available" },
    })),
    onCancel: vi.fn(),
    requestRender: vi.fn(),
    ...overrides,
  });
}

describe("TuiProviderManager", () => {
  it("starts the independent Codex OAuth flow from its provider row", async () => {
    const onConnectCodex = vi.fn(async () => ({
      state: "pending" as const,
      providerId: "openai-codex" as const,
      authUrl: "https://auth.openai.example/authorize",
    }));
    const manager = createManager({ onConnectCodex });

    manager.handleInput("\u001b[A");
    expect(stripAnsi(manager.render(90).join("\n"))).toContain(
      "Not connected · Enter or Space to connect",
    );
    manager.handleInput("\r");

    await vi.waitFor(() => expect(onConnectCodex).toHaveBeenCalledOnce());
  });

  it("resumes the Codex login panel while sign-in is pending", async () => {
    const onConnectCodex = vi.fn(async () => ({
      state: "pending" as const,
      providerId: "openai-codex" as const,
      authUrl: "https://auth.openai.example/authorize",
    }));
    const pendingSnapshot: AuraProviderSnapshot = {
      ...snapshot,
      providers: snapshot.providers.map((provider) =>
        provider.kind === "codex-oauth"
          ? { ...provider, status: { state: "pending" } }
          : provider,
      ),
    };
    const manager = createManager({
      snapshot: pendingSnapshot,
      onConnectCodex,
    });

    manager.handleInput("\u001b[A");
    manager.handleInput("\r");

    await vi.waitFor(() => expect(onConnectCodex).toHaveBeenCalledOnce());
  });

  it("uses the Pi cancel binding to close the provider list", () => {
    const onCancel = vi.fn();
    const manager = createManager({ onCancel });

    manager.handleInput("\x03");

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("renders the sources and the refresh action without an add row", () => {
    const rendered = stripAnsi(createManager().render(84).join("\n"));

    expect(rendered).toContain("Providers");
    expect(rendered).not.toContain("OAuth");
    expect(rendered).toContain("OpenAI Codex");
    expect(rendered).toContain("OpenAI");
    expect(rendered).toContain("r refresh models");
    expect(rendered).not.toContain("Add custom provider");
    expect(rendered).not.toContain("a add");
  });

  it("ignores the removed add shortcut and refuses to delete the Codex source", () => {
    const onRefresh = vi.fn(async () => snapshot);
    const onDelete = vi.fn(async () => undefined);
    const manager = createManager({ onRefresh, onDelete });

    manager.handleInput("a");
    manager.handleInput("d");
    manager.handleInput("y");

    const rendered = stripAnsi(manager.render(84).join("\n"));
    expect(rendered).toContain("Only custom connections can be deleted.");
    expect(rendered).not.toContain("Add provider");
    expect(onDelete).not.toHaveBeenCalled();
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it.each([
    ["the sign-in row", 0],
    ["the row with its models", 1],
  ])("signs out of ChatGPT from %s only after y", async (_row, moves) => {
    const connected: AuraProviderSnapshot = {
      providers: [
        { ...snapshot.providers[0]!, status: { state: "connected" } },
        {
          ...snapshot.providers[1]!,
          providerId: "custom_provider:openai-codex",
          name: "OpenAI Codex",
          readOnly: true,
        },
      ],
    };
    const onDelete = vi.fn(async () => undefined);
    const manager = createManager({
      snapshot: connected,
      onDelete,
      onRefresh: vi.fn(async () => snapshot),
    });
    manager.handleInput("\u001b[A");
    expect(stripAnsi(manager.render(90).join("\n"))).toContain("Connected · d to sign out");
    for (let move = 0; move < moves; move += 1) manager.handleInput("\u001b[B");

    manager.handleInput("d");
    const confirmation = stripAnsi(manager.render(90).join("\n"));
    expect(confirmation).toContain("Sign out of ChatGPT?");
    expect(confirmation).not.toContain("API Key");
    manager.handleInput("\r");
    expect(onDelete).not.toHaveBeenCalled();

    manager.handleInput("d");
    manager.handleInput("y");
    await vi.waitFor(() =>
      expect(stripAnsi(manager.render(90).join("\n"))).toContain("Signed out of ChatGPT."),
    );
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("custom_provider:openai-codex");
  });

  it("deletes a custom connection only after y and cancels on any other key", async () => {
    const onDelete = vi.fn(async () => undefined);
    const remaining: AuraProviderSnapshot = {
      ...snapshot,
      providers: snapshot.providers.filter(
        (provider) => provider.kind !== "custom",
      ),
    };
    const onRefresh = vi.fn(async () => remaining);
    const manager = createManager({ onDelete, onRefresh });

    manager.handleInput("\u001b[B");
    manager.handleInput("d");
    const confirmation = stripAnsi(manager.render(90).join("\n"));
    expect(confirmation).toContain("Delete OpenAI?");
    expect(confirmation).toContain("all 1 configured model.");
    expect(confirmation).toContain("y delete   any other key cancel");

    manager.handleInput("\r");
    expect(stripAnsi(manager.render(90).join("\n"))).toContain("Providers");
    manager.handleInput("d");
    manager.handleInput("n");
    expect(onDelete).not.toHaveBeenCalled();

    manager.handleInput("d");
    manager.handleInput("Y");
    await vi.waitFor(() =>
      expect(stripAnsi(manager.render(90).join("\n"))).toContain(
        "Deleted OpenAI and its 1 model.",
      ),
    );
    expect(onDelete).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledWith("custom_provider:openai");
    const rows = stripAnsi(manager.render(90).join("\n"));
    expect(rows).not.toContain("Enabled · 1 model");
    expect(rows).toContain("› ○ OpenAI Codex");
  });

  it("reports a stale list instead of a failed deletion when only the reload fails", async () => {
    const onDelete = vi.fn(async () => undefined);
    const onRefresh = vi.fn(async () => {
      throw new Error("runtime unavailable");
    });
    const manager = createManager({ onDelete, onRefresh });

    manager.handleInput("\u001b[B");
    manager.handleInput("d");
    manager.handleInput("y");

    await vi.waitFor(() =>
      expect(stripAnsi(manager.render(180).join("\n"))).toContain(
        "Deleted OpenAI, but the list could not refresh",
      ),
    );
    const rendered = stripAnsi(manager.render(180).join("\n"));
    expect(rendered).not.toContain("Couldn't delete OpenAI");
    expect(rendered).not.toContain("unchanged");
  });

  it("keeps the connection listed when deletion fails", async () => {
    const onDelete = vi.fn(async () => {
      throw new Error("Switch to another model before deleting this provider");
    });
    const onRefresh = vi.fn(async () => snapshot);
    const manager = createManager({ onDelete, onRefresh });

    manager.handleInput("\u001b[B");
    manager.handleInput("d");
    manager.handleInput("y");

    await vi.waitFor(() =>
      expect(stripAnsi(manager.render(180).join("\n"))).toContain(
        "Switch to another model before deleting this provider",
      ),
    );
    expect(stripAnsi(manager.render(180).join("\n"))).toContain(
      "Enabled · 1 model",
    );
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("explains when a host does not support editing a custom row", () => {
    const manager = createManager();

    manager.handleInput("\u001b[B");
    manager.handleInput("e");

    expect(stripAnsi(manager.render(84).join("\n"))).toContain(
      "This connection cannot be edited in this host.",
    );
  });

  it("never marks a custom provider as the in-use source", () => {
    // `active` only means "owns the selected model", so it must not render as ●.
    const withSelectedCustomModel: AuraProviderSnapshot = {
      ...snapshot,
      providers: snapshot.providers.map((provider) =>
        provider.providerId === "custom_provider:openai"
          ? { ...provider, active: true }
          : provider,
      ),
    };
    const manager = createManager({ snapshot: withSelectedCustomModel });

    const lines = stripAnsi(manager.render(90).join("\n")).split("\n");
    const customRow = lines.find((line) => line.includes("OpenAI") && !line.includes("Codex"));

    expect(customRow).not.toContain("●");
    expect(customRow).toContain("○");
    expect(lines.filter((line) => line.includes("●"))).toHaveLength(0);
  });

  it("shows the base URL and models so a custom row stays inspectable", () => {
    const manager = createManager();

    manager.handleInput("\u001b[B");

    const rendered = stripAnsi(manager.render(90).join("\n"));
    expect(rendered).toContain("https://api.openai.com/v1");
    expect(rendered).toContain("GPT-4.1");
    expect(rendered).toContain("openai-completions");
    expect(rendered).toContain("sk-****1234");
  });

  it("redacts credentials and URL parameters from a custom provider", () => {
    const credentialed: AuraProviderSnapshot = {
      ...snapshot,
      providers: snapshot.providers.map((provider) =>
        provider.providerId === "custom_provider:openai"
          ? {
              ...provider,
              baseUrl:
                "https://user:password@host.example.test/v1?token=query-secret#fragment-secret",
            }
          : provider,
      ),
    };
    const manager = createManager({ snapshot: credentialed });

    manager.handleInput("\u001b[B");

    const rendered = stripAnsi(manager.render(120).join("\n"));
    expect(rendered).toContain("https://host.example.test/v1");
    expect(rendered).not.toContain("user:password");
    expect(rendered).not.toContain("query-secret");
    expect(rendered).not.toContain("fragment-secret");
  });

  it("keeps custom rows informational instead of toggling them", async () => {
    const onRefresh = vi.fn(async () => snapshot);
    const manager = createManager({ onRefresh });

    manager.handleInput("\u001b[B");
    manager.handleInput(" ");

    await vi.waitFor(() =>
      expect(stripAnsi(manager.render(84).join("\n"))).toContain(
        "This connection cannot be edited in this host.",
      ),
    );
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("still runs a connectivity test for a custom provider", async () => {
    const onTest = vi.fn(async () => ({
      success: true,
      status: { state: "available" },
    }));
    const manager = createManager({ onTest });

    manager.handleInput("\u001b[B");
    manager.handleInput("t");

    await vi.waitFor(() =>
      expect(onTest).toHaveBeenCalledWith("custom_provider:openai"),
    );
  });

  it("renders a disabled custom provider without the in-use marker", () => {
    // Regression caught: a leftover selected model rendered `● … Disabled`,
    // claiming a provider Runtime no longer resolves is the active source.
    const disabled: AuraProviderSnapshot = {
      ...snapshot,
      providers: snapshot.providers.map((provider) =>
        provider.providerId === "custom_provider:openai"
          ? { ...provider, enabled: false, active: false }
          : provider,
      ),
    };
    const manager = createManager({ snapshot: disabled });

    const row = stripAnsi(manager.render(90).join("\n"))
      .split("\n")
      .find((line) => line.includes("OpenAI") && !line.includes("Codex"));

    expect(row).toBeDefined();
    expect(row).toContain("Disabled");
    expect(row).toContain("–");
    expect(row).not.toContain("●");
  });

  it("does not refresh or render after the manager is disposed mid-operation", async () => {
    let resolveDelete: (() => void) | undefined;
    const deletion = new Promise<void>((resolve) => {
      resolveDelete = resolve;
    });
    const requestRender = vi.fn();
    const onRefresh = vi.fn(async () => snapshot);
    const manager = createManager({
      onDelete: vi.fn(() => deletion),
      onRefresh,
      requestRender,
    });
    manager.handleInput("\u001b[B");
    manager.handleInput("d");
    manager.handleInput("y");
    const rendersBeforeDispose = requestRender.mock.calls.length;

    manager.dispose();
    resolveDelete?.();
    await deletion;
    await Promise.resolve();

    expect(onRefresh).not.toHaveBeenCalled();
    expect(requestRender).toHaveBeenCalledTimes(rendersBeforeDispose);
  });
});

it("opens the custom editor and keeps the provider ID and revision when replacing a Key", async () => {
  const onSaveCustom = vi.fn(async () => ({ success: true }));
  const manager = createManager({ onSaveCustom });
  manager.handleInput("\u001b[B");
  manager.handleInput("e");
  expect(stripAnsi(manager.render(100).join("\n"))).toContain("Edit OpenAI");
  manager.handleInput("\r");
  manager.handleInput("replacement-secret");
  manager.handleInput("\r");
  expect(stripAnsi(manager.render(100).join("\n"))).not.toContain(
    "replacement-secret",
  );
  for (let i = 0; i < 4; i++) manager.handleInput("\u001b[B");
  manager.handleInput("\r");
  await vi.waitFor(() => expect(onSaveCustom).toHaveBeenCalledOnce());
  expect(onSaveCustom).toHaveBeenCalledWith(
    expect.objectContaining({
      providerId: "custom_provider:openai",
      expectedRevision: "rev-1",
      apiKey: "replacement-secret",
      saveAndUse: false,
    }),
  );
  await vi.waitFor(() =>
    expect(stripAnsi(manager.render(110).join("\n"))).toContain(
      "All its models now use the new API Key.",
    ),
  );
});

it("refreshes the selected provider once and reports new models", async () => {
  const onRefreshModels = vi.fn(async () => 2);
  const manager = createManager({ onRefreshModels });
  manager.handleInput("\u001b[B");
  manager.handleInput("r");
  manager.handleInput("r");
  await vi.waitFor(() =>
    expect(stripAnsi(manager.render(110).join("\n"))).toContain(
      "Added 2 new model(s)",
    ),
  );
  expect(onRefreshModels).toHaveBeenCalledOnce();
  expect(onRefreshModels).toHaveBeenCalledWith(snapshot.providers[1]);
});

it("shows discovery failures and allows a retry", async () => {
  const onRefreshModels = vi
    .fn()
    .mockRejectedValueOnce(new Error("HTTP 401"))
    .mockResolvedValueOnce(0);
  const manager = createManager({ onRefreshModels });
  manager.handleInput("\u001b[B");
  manager.handleInput("r");
  await vi.waitFor(() =>
    expect(stripAnsi(manager.render(180).join("\n"))).toContain("HTTP 401"),
  );
  manager.handleInput("r");
  await vi.waitFor(() =>
    expect(stripAnsi(manager.render(110).join("\n"))).toContain(
      "Models are already up to date.",
    ),
  );
});
