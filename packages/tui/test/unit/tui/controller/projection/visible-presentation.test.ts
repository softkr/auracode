import { describe, expect, it, vi } from "vitest";
import { resolveTuiVisiblePresentation } from "../../../../../src/tui/controller/projection/visible-presentation.js";
import { createTranscriptCell } from "../../../../../src/tui/transcript/model.js";
import { TranscriptStore } from "../../../../../src/tui/transcript/store.js";
import { createTuiHostKeybindings } from "../../../../../src/tui/shell/keybindings.js";
import { formatTuiShortcut } from "../../../../../src/tui/shell/shortcut-labels.js";
import { normalizeAccountStatus } from "../../../../../src/runtime/adapters/normalizers.js";
import { TuiWelcome } from "../../../../../src/tui/shell/welcome/component.js";
import { stripAnsi } from "../../../../../src/tui/rendering/text.js";
import { LIGHTWEIGHT_SESSION_PURPOSE } from "@mavis/protocol/local";

const defaultQueueLabel = `${formatTuiShortcut("alt+enter")} queue`;

const idleChat = {
  status: "idle" as const,
  sessions: [],
};

function resolve(
  overrides: Partial<Parameters<typeof resolveTuiVisiblePresentation>[0]> = {},
) {
  return resolveTuiVisiblePresentation({
    snapshot: idleChat,
    connection: { phase: "live", generation: 1 },
    surface: "conversation",
    currentLiveRunId: undefined,
    transcript: new TranscriptStore(),
    runtimeQueuedCount: 0,
    queueEnabled: true,
    activePermission: false,
    activeQuestionnaire: false,
    compacting: false,
    attachmentCount: 0,
    version: "0.1.0",
    workspace: "/workspace",
    ...overrides,
  });
}

describe("visible presentation selector", () => {
  it("keeps the idle surface focused on the Composer", () => {
    expect(resolve()).toMatchObject({
      activity: { phase: "idle" },
      composer: {
        surface: "conversation",
        mode: "message",
        attachmentCount: 0,
      },
      shell: {
        version: "0.1.0",
        workspace: "/workspace",
        runtimeStatus: "ready",
      },
    });
  });

  it("updates both side conversation footers and queued input hints after rebinding", () => {
    const { registry, manager, hostOverrides } = createTuiHostKeybindings({
      platform: "linux",
      suspendSupported: true,
    });
    const side = () =>
      resolve({ keybindings: registry, sideConversation: { view: "side" } });
    const parent = () =>
      resolve({ keybindings: registry, sideConversation: { view: "parent" } });
    const originalSideLabel = side().composer.contextLabel;
    const originalParentLabel = parent().composer.contextLabel;

    manager.setUserBindings({
      ...hostOverrides,
      "app.toggle-side-session": ["ctrl+x", "alt+x"],
      "app.clear": "ctrl+q",
      "tui.input.submit": "ctrl+s",
    });
    expect(side().composer.contextLabel).toBe(
      "Side from main session · Ctrl+X / Alt+X to main · Ctrl+Q to close",
    );
    expect(parent().composer.contextLabel).toBe("Ctrl+X / Alt+X for side");
    expect(
      resolve({ keybindings: registry, runtimeQueuedCount: 1 }).composer.hint,
    ).toBe("Message · Ctrl+S send");

    manager.setUserBindings({
      ...hostOverrides,
      "app.toggle-side-session": [],
      "app.clear": [],
    });
    expect(side().composer.contextLabel).toBe(
      "Side from main session · Unbound to main · Unbound to close",
    );
    expect(parent().composer.contextLabel).toBe("Unbound for side");

    manager.setUserBindings(hostOverrides);
    expect(side().composer.contextLabel).toBe(originalSideLabel);
    expect(parent().composer.contextLabel).toBe(originalParentLabel);
  });

  it("projects an idle /goal draft as the client-aligned Goal composer mode", () => {
    expect(
      resolve({ goalDraft: true, attachmentCount: 1 }).composer,
    ).toMatchObject({
      mode: "goal",
      attachmentCount: 1,
    });
    expect(
      resolve({ goalDraft: true, currentLiveRunId: "turn-1" }).composer.mode,
    ).toBe("follow-up");
  });

  it("shows the active Session workspace after opening a Session from another workspace", () => {
    expect(
      resolve({
        snapshot: {
          ...idleChat,
          session: {
            sessionId: "session-other",
            workspaceDir: "/other/workspace",
          },
        },
      }).shell.workspace,
    ).toBe("/other/workspace");
  });

  it("projects lightweight mode only for the exact persisted Session purpose", () => {
    const shellForPurpose = (purpose: string | undefined) =>
      resolve({
        snapshot: {
          ...idleChat,
          session: {
            sessionId: "resumed",
            ...(purpose ? { purpose } : {}),
          },
        },
      }).shell;

    expect(shellForPurpose(LIGHTWEIGHT_SESSION_PURPOSE).lightweightMode).toBe(true);
    for (const purpose of [
      undefined,
      "code-review:context-mode:lightweight",
      "context-mode:lightweight:im",
    ]) {
      expect(shellForPurpose(purpose)).not.toHaveProperty("lightweightMode");
    }
  });

  it("projects Runtime context independently from account quota and cache metrics", () => {
    const contextUsage = {
      usedTokens: 80,
      contextWindowTokens: 100,
      totalCountSource: "LOCAL_ESTIMATE" as const,
      components: [],
    };
    const shell = resolve({
      snapshot: {
        ...idleChat,
        contextSnapshot: { status: "live", contextUsage },
      },
    }).shell;
    expect(shell.contextUsage).toEqual(contextUsage);
    expect(shell.sessionCacheReadRatio).toBeUndefined();
  });

  it("shows the selected default context window before a Session exists", () => {
    expect(
      resolve({
        selectedModel: {
          providerId: "acme",
          modelId: "acme-M3",
          contextLimit: 1_000_000,
        },
      }).shell.contextWindowTokens,
    ).toBe(1_000_000);
  });

  it("uses only the active Session snapshot instead of a global selection", () => {
    const input = {
      selectedModel: {
        providerId: "acme",
        modelId: "acme-M3",
        contextLimit: 1_000_000,
      },
      snapshot: {
        ...idleChat,
        session: { sessionId: "existing" },
      },
    };
    expect(resolve(input).shell.contextWindowTokens).toBeUndefined();
    expect(
      resolve({
        ...input,
        snapshot: {
          ...input.snapshot,
          contextSnapshot: {
            status: "live",
            model: {
              provider: "acme",
              id: "acme-M3",
              contextWindow: 200_000,
            },
          },
        },
      }).shell.contextWindowTokens,
    ).toBe(200_000);
    expect(
      resolve({
        ...input,
        snapshot: { ...idleChat, session: { sessionId: "other" } },
      }).shell.contextWindowTokens,
    ).toBeUndefined();
  });

  it("projects the active Session cache read ratio into the status shell", () => {
    expect(
      resolve({
        snapshot: {
          ...idleChat,
          session: { sessionId: "session-1", workspaceDir: "/workspace" },
          sessionUsage: {
            inputTokens: 10,
            cacheReadTokens: 80,
            cacheWriteTokens: 10,
          },
        },
      }).shell.sessionCacheReadRatio,
    ).toBe(0.8);
  });

  it("shows one aggregate loading line before the first concrete Turn activity", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, status: "starting", activeTurnId: "turn-1" },
      currentLiveRunId: "turn-1",
      transcript: new TranscriptStore([
        createTranscriptCell({
          id: "thinking-placeholder",
          kind: "thinking",
          status: "running",
          content: "",
          turnId: "turn-1",
          createdAtMs: 1,
        }),
      ]),
    });

    expect(presentation.activity).toEqual({
      phase: "loading",
      runId: "turn-1",
      controls: ["guide", "details", "interrupt"],
      draftLabel: defaultQueueLabel,
    });
    expect(presentation.composer).toMatchObject({
      mode: "follow-up",
      headerHidden: true,
    });
    expect(presentation.composer.hint).toBeUndefined();
  });

  it("anchors the run timer to the recorded Turn start instead of the projection switch", () => {
    const turnStartedAtMs = vi.fn((turnId: string) => (turnId === "turn-1" ? 1_000 : undefined));

    expect(
      resolve({
        snapshot: { ...idleChat, status: "running", activeTurnId: "turn-1" },
        currentLiveRunId: "turn-1",
        turnStartedAtMs,
      }).activity,
    ).toMatchObject({ phase: "loading", runId: "turn-1", startedAtMs: 1_000 });
    expect(
      resolve({
        snapshot: { ...idleChat, status: "running", activeTurnId: "turn-unknown" },
        currentLiveRunId: "turn-unknown",
        turnStartedAtMs,
      }).activity,
    ).not.toHaveProperty("startedAtMs");
  });

  it("keeps a pending Runtime stop more urgent than a transient warning", () => {
    expect(
      resolve({
        runtimeStoppingRunId: "turn-stopping",
        transientHint: "Run /btw first.",
        transientHintTone: "warning",
      }).composer.hintTone,
    ).toBe("danger");
  });

  it("keeps a recovered Runtime turn visible as Stopping until the terminal event arrives", () => {
    const presentation = resolve({
      currentLiveRunId: "turn-recovered",
      runtimeStoppingRunId: "turn-recovered",
    });

    expect(presentation.activity).toEqual({
      phase: "stopping",
      runId: "turn-recovered",
      draftLabel: defaultQueueLabel,
    });
    expect(presentation.composer).toMatchObject({
      mode: "follow-up",
      hint: "Stopping · draft preserved",
      hintTone: "danger",
    });
  });

  it.each([
    { keys: "ctrl+enter", attachmentCount: 0, label: "Ctrl+Enter queue" },
    {
      keys: "ctrl+enter",
      attachmentCount: 1,
      label: "1 attachment · Ctrl+Enter queue",
    },
    {
      keys: ["ctrl+enter", "alt+enter"],
      attachmentCount: 2,
      label: "2 attachments · Ctrl+Enter / Alt+Enter queue",
    },
    { keys: [], attachmentCount: 0, label: "Unbound queue" },
  ] as const)(
    "uses the effective queue binding in the merged draft label: $label",
    ({ keys, attachmentCount, label }) => {
      const { registry } = createTuiHostKeybindings({
        platform: "linux",
        suspendSupported: true,
        userOverrides: {
          "run.queue-draft": typeof keys === "string" ? keys : [...keys],
        },
      });

      expect(
        resolve({
          currentLiveRunId: "turn-1",
          keybindings: registry,
          attachmentCount,
        }).activity.draftLabel,
      ).toBe(label);
    },
  );

  it("names the running Tool without repeating its target", () => {
    const presentation = resolve({
      currentLiveRunId: "turn-1",
      transcript: new TranscriptStore([
        createTranscriptCell({
          id: "tool-1",
          kind: "tool",
          status: "running",
          title: "Read",
          content: JSON.stringify({ path: "src/app.ts" }),
          turnId: "turn-1",
          createdAtMs: 1,
        }),
      ]),
    });

    expect(presentation.activity).toEqual({
      phase: "running",
      runId: "turn-1",
      label: "Reading",
      controls: ["guide", "details", "interrupt"],
      draftLabel: defaultQueueLabel,
    });
    expect(JSON.stringify(presentation.activity)).not.toContain("src/app.ts");
  });

  it.each([
    [{ kind: "thinking", content: "Checking" }, "Thinking"],
    [{ kind: "tool", title: "edit" }, "Editing"],
    [{ kind: "tool", title: "write" }, "Writing"],
    [{ kind: "tool", title: "bash" }, "Running"],
    [{ kind: "tool", title: "mcp__docs__find" }, "Calling"],
    [{ kind: "tool", title: "custom_tool" }, "Running"],
    [{ kind: "assistant", content: "Done" }, "Responding"],
    [{ kind: "assistant-preamble", content: "First" }, "Responding"],
  ] as const)("names the current step %o", (step, label) => {
    const cell = (id: string, status: "running" | "succeeded", source: object) =>
      createTranscriptCell({
        id,
        status,
        kind: "tool",
        title: "grep",
        content: "",
        turnId: "turn-1",
        createdAtMs: 1,
        ...source,
      });
    // The latest open step wins over an earlier open one and a later settled one.
    const transcript = new TranscriptStore([
      cell("open", "running", {}),
      cell("current", "running", step),
      cell("settled", "succeeded", {}),
    ]);
    expect(
      resolve({ currentLiveRunId: "turn-1", transcript }).activity,
    ).toMatchObject({ phase: "running", label });
  });

  it("projects current-turn output throughput into the active line", () => {
    const presentation = resolve({
      snapshot: {
        ...idleChat,
        activeTurnId: "turn-1",
        outputTokensPerSecond: 63,
      },
    });

    expect(presentation.activity).toMatchObject({
      runId: "turn-1",
      outputTokensPerSecond: 63,
    });
  });

  it("keeps visible blocking flags on the interaction surface", () => {
    const permission = resolve({ activePermission: true });
    const questionnaire = resolve({ activeQuestionnaire: true });

    expect(permission.activity.phase).toBe("idle");
    expect(questionnaire.activity.phase).toBe("idle");
  });

  it("uses the Activity line for reconnecting without replacing an active decision panel", () => {
    const presentation = resolve({
      connection: {
        phase: "disconnected",
        generation: 1,
        lastError: "authentication expired",
      },
      activePermission: true,
    });

    expect(presentation.activity).toEqual({
      phase: "reconnecting",
      runId: undefined,
      message: "authentication expired",
    });
    expect(presentation.composer).toMatchObject({
      mode: "blocked",
      attention: "permission",
    });
  });

  it("offers interrupt without guidance when the Queue feature is disabled", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, activeTurnId: "turn-1" },
      queueEnabled: false,
    });

    expect(presentation.activity).toMatchObject({
      controls: ["details", "interrupt"],
    });
    expect(presentation.activity.draftLabel).toBeUndefined();
    expect(presentation.composer.mode).toBe("working");
  });

  it("offers guidance and queueing when the Draft has attachments", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, activeTurnId: "turn-1" },
      attachmentCount: 1,
    });

    expect(presentation.activity).toMatchObject({
      controls: ["guide", "details", "interrupt"],
      draftLabel: `1 attachment · ${defaultQueueLabel}`,
    });
  });

  it("keeps the automatic retry line to attempt, delay, and reason", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, activeTurnId: "turn-1" },
      llmRetry: {
        type: "session.llm_retry",
        timestampMs: 100,
        source: "runtime",
        sessionId: "session-1",
        turnId: "turn-1",
        callId: "call-1",
        scope: "agent",
        status: "waiting",
        retryAttempt: 2,
        maxRetries: 5,
        requestAttempt: 3,
        delayMs: 2_500,
        error: { reason: "rate_limited", code: 50_111 },
      },
    });

    expect(presentation.activity).toMatchObject({
      phase: "retrying",
      message: "Retrying 2/5 in 3s · Rate Limited",
    });
  });

  it("falls back to the error code when an automatic retry has no known reason", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, activeTurnId: "turn-1" },
      llmRetry: {
        type: "session.llm_retry",
        timestampMs: 100,
        source: "runtime",
        sessionId: "session-1",
        turnId: "turn-1",
        callId: "call-1",
        scope: "agent",
        status: "waiting",
        retryAttempt: 2,
        maxRetries: 5,
        requestAttempt: 3,
        error: { reason: "unknown", code: 50_113 },
      },
    });

    expect(presentation.activity).toMatchObject({
      phase: "retrying",
      message: "Retrying 2/5 · code 50113",
    });
  });

  it("withdraws both run controls once the Turn is already stopping", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, activeTurnId: "turn-1", cancelling: true },
    });

    expect(presentation.activity).toEqual({
      phase: "stopping",
      runId: "turn-1",
      draftLabel: defaultQueueLabel,
    });
  });

  it("never advertises run controls for a compaction, which runs without a Turn", () => {
    const presentation = resolve({ compacting: true });

    expect(presentation.activity).toEqual({
      phase: "compacting",
      runId: undefined,
      draftLabel: defaultQueueLabel,
    });
  });

  it("shows a Runtime initialization error when no Transcript cell can carry it", () => {
    expect(
      resolve({
        snapshot: {
          status: "error",
          sessions: [],
          error: "Unable to connect to the Runtime on port 1234",
        },
        surface: "welcome",
      }).activity,
    ).toEqual({
      phase: "error",
      message: "Unable to connect to the Runtime on port 1234",
    });
  });

  it("keeps reporting a settled failure once its error is already in the Transcript", () => {
    const error = "The response failed: provider unavailable";
    const presentation = resolve({
      snapshot: { ...idleChat, status: "error", error },
      transcript: new TranscriptStore([
        createTranscriptCell({
          id: "err-1",
          kind: "error",
          status: "failed",
          content: error,
          turnId: "turn-1",
          createdAtMs: 1,
        }),
      ]),
    });

    expect(presentation.activity).toEqual({
      phase: "error",
      errorSettled: true,
      runId: "turn-1",
    });
  });

  it("tags a settled failure with the turn id from its own failed transcript cell", () => {
    const error = "The response failed: provider unavailable";
    const presentation = resolve({
      snapshot: { ...idleChat, status: "error", error },
      transcript: new TranscriptStore([
        createTranscriptCell({
          id: "err-1",
          kind: "error",
          status: "failed",
          content: error,
          turnId: "turn_boom",
          createdAtMs: 1,
        }),
      ]),
    });

    expect(presentation.activity).toEqual({
      phase: "error",
      errorSettled: true,
      runId: "turn_boom",
    });
  });

  it("reports a session-level error without blaming the last settled turn", () => {
    const presentation = resolve({
      snapshot: {
        ...idleChat,
        status: "error",
        error: "Couldn't refresh this session.",
      },
    });

    expect(presentation.activity).toEqual({
      phase: "error",
      message: "Couldn't refresh this session.",
    });
  });

  it("still tags an active-turn failure that is not yet transcribed with the live turn id", () => {
    // When the turn is still the active one, the live id is authoritative even before the error
    // reaches the transcript — this is a real turn failure, not a session-level one.
    const presentation = resolve({
      snapshot: {
        ...idleChat,
        status: "error",
        error: "provider unavailable",
        activeTurnId: "turn_live",
      },
      currentLiveRunId: "turn_live",
    });

    expect(presentation.activity).toEqual({
      phase: "error",
      message: "provider unavailable",
      runId: "turn_live",
    });
  });

  it("does not treat the initial connection snapshot as a reconnect", () => {
    expect(
      resolve({ connection: { phase: "snapshotting", generation: 0 } })
        .activity,
    ).toEqual({
      phase: "idle",
    });
  });

  it("keeps queued content in the Follow-up panel instead of the Activity line", () => {
    const presentation = resolve({ runtimeQueuedCount: 2 });

    expect(presentation.activity).toEqual({ phase: "idle" });
    expect(presentation.composer.mode).toBe("follow-up");
    expect(JSON.stringify(presentation.activity)).not.toContain("2");
  });

  it("uses CLI product language for account state", () => {
    expect(resolve().shell.accountStatus).toBe("Checking provider");
    expect(
      resolve({
        snapshot: {
          status: "idle",
          sessions: [],
          account: { status: "ready", warnings: [] },
        },
      }).shell.accountStatus,
    ).toBe("Provider ready");
    expect(
      resolve({
        snapshot: {
          status: "idle",
          sessions: [],
          account: { status: "needs-provider", warnings: [] },
        },
      }).shell.accountStatus,
    ).toBe("Connect a model with /login or /provider");
  });

  it.each([
    ["custom provider", "custom_provider:test", false, [], undefined, false],
    [
      "custom provider with no saved API key",
      "custom_provider:test",
      false,
      ["Provider API key is not configured"],
      "Setup warning",
      false,
    ],
    ["no configured provider", "acme", true, [], "Connect a model with /login or /provider", true],
    [
      "no configured provider and with a warning",
      "acme",
      true,
      ["Selected model is unavailable"],
      "Connect a model with /login or /provider",
      true,
    ],
  ] as const)(
    "renders the selected route's readiness: %s",
    (_name, providerId, needsProvider, warnings, notice, providerRequired) => {
      const account = normalizeAccountStatus({
        selection: {
          providerId,
          modelId: "test-model",
          defaultModel: `${providerId}/test-model`,
        },
        provider: { id: providerId, authMode: "api-key" },
        needsProvider,
        warnings,
      });
      const { shell } = resolve({
        snapshot: { ...idleChat, account },
        selectedModel: {
          providerId,
          modelId: "test-model",
          displayName: "Selected model",
        },
      });
      expect(shell.model).toBe("Selected model");
      expect(account.warnings).toEqual(warnings);
      for (const width of [50, 80, 120]) {
        const rendered = stripAnsi(new TuiWelcome(shell).render(width).join("\n"));
        if (notice) expect(rendered).toContain(notice);
        else expect(rendered).not.toMatch(/ready|provider required|warning|connect a model with/iu);
        expect(rendered.includes("Connect a model with /login or /provider")).toBe(providerRequired);
        if (warnings.length && !providerRequired) {
          expect(rendered).toContain("/provider or /status");
        }
      }
    },
  );

  it.each([
    [
      'defaultModel must use the "provider/model" format.',
      "Choose a /model · no default is set",
    ],
    [
      "Config file is not valid YAML at line 3, column 2.",
      "See /doctor · Config file is not valid YAML at line 3, column 2",
    ],
  ])("says what is wrong with the setup and what to do: %s", (warning, notice) => {
    const { shell } = resolve({
      snapshot: {
        ...idleChat,
        account: {
          status: "warning",
          defaultModel: "custom_provider:deepseek/deepseek-flash",
          warnings: [warning],
        },
      },
    });
    expect(shell.model).toBe("deepseek/deepseek-flash");
    const rendered = stripAnsi(new TuiWelcome(shell).render(80).join("\n"));
    expect(rendered).toContain(notice);
    expect(rendered).not.toContain("Setup warning");
  });

  it("says nothing about an unavailable default model, but keeps the other warnings", () => {
    const unavailable =
      'defaultModel "custom_provider:acme/gone" is not available; choose a configured provider/model.';
    const render = (warnings: string[]) => {
      const { shell } = resolve({
        snapshot: {
          ...idleChat,
          account: { status: "warning", defaultModel: "custom_provider:acme/gone", warnings },
        },
      });
      return stripAnsi(new TuiWelcome(shell).render(100).join("\n"));
    };
    expect(render([unavailable])).toContain("acme/gone");
    expect(render([unavailable])).not.toMatch(/unavailable|warning|\/model ·/iu);
    expect(render([unavailable, "Provider API key is not configured"])).toContain("Setup warning");
  });

  it("does not infer readiness from a model label while account state is unknown", () => {
    for (const account of [
      undefined,
      normalizeAccountStatus({ auth: { tokenPresent: false } }),
    ]) {
      const { shell } = resolve({
        snapshot: { ...idleChat, account },
        selectedModel: { providerId: "custom_provider:test", modelId: "test-model" },
      });
      const rendered = stripAnsi(new TuiWelcome(shell).render(80).join("\n"));
      expect(rendered.includes("Provider unavailable")).toBe(account !== undefined);
      expect(rendered).not.toMatch(/ready/iu);
      expect(rendered).not.toContain("Provider required");
      expect(rendered).not.toContain("Connect a model with /login or /provider");
    }
  });

  it("projects the selected model without live activity details", () => {
    const presentation = resolve({
      currentLiveRunId: "turn-1",
      selectedModel: {
        providerId: "acme",
        modelId: "acme-M2.7",
        displayName: "m2.7",
        variant: "high",
      },
      snapshot: {
        status: "running",
        sessions: [],
        account: {
          status: "ready",
          authMode: "api-key",
          warnings: [],
        },
      },
    });

    expect(presentation.shell).toMatchObject({
      model: "m2.7#high",
      accountStatus: "Provider ready",
      busy: true,
    });
    expect(JSON.stringify(presentation.shell)).not.toMatch(
      /Esc|Read|Thinking|waiting/u,
    );
  });

  it("projects switchable Thinking independently from the selected model label", () => {
    expect(
      resolve({
        selectedModel: {
          providerId: "acme",
          modelId: "acme-M3",
          displayName: "acme-M3",
          selected: true,
          variant: "thinking",
          thinkingConfig: { mode: "switchable", defaultValue: "true" },
        },
      }).shell,
    ).toMatchObject({ model: "acme-M3", thinking: "on" });
    expect(
      resolve({
        selectedModel: {
          providerId: "acme",
          modelId: "acme-M3",
          displayName: "acme-M3",
          selected: true,
          variant: "",
          thinkingConfig: { mode: "switchable", defaultValue: "false" },
        },
      }).shell,
    ).toMatchObject({ model: "acme-M3", thinking: "off" });
  });

  it("projects forced Thinking and hides undisclosed Thinking state", () => {
    expect(
      resolve({
        selectedModel: {
          providerId: "acme",
          modelId: "acme-M3",
          thinkingConfig: { mode: "forced_on" },
        },
      }).shell,
    ).toMatchObject({ model: "acme/acme-M3", thinking: "on" });
    expect(
      resolve({
        selectedModel: {
          providerId: "provider",
          modelId: "hidden-model",
          variant: "thinking",
          thinkingConfig: { mode: "hidden" },
        },
      }).shell,
    ).not.toHaveProperty("thinking");
  });

  it("projects Session effort only while thinking is enabled", () => {
    const model = {
      providerId: "custom_provider:byok",
      modelId: "byok-large-5",
      displayName: "byok-large-5",
      selected: true,
      effortOptions: ["low", "medium", "high", "xhigh", "max"],
      variant: "",
      thinkingConfig: { mode: "switchable", defaultValue: "false" },
    };

    expect(
      resolve({
        selectedModel: { ...model, variant: "thinking" },
        selectedEffort: "max",
      }).shell,
    ).toMatchObject({
      model: "byok-large-5",
      effort: "max",
    });
    const off = resolve({ selectedModel: model, selectedEffort: "max" }).shell;
    expect(off).toMatchObject({ thinking: "off" });
    expect(off).not.toHaveProperty("effort");
    expect(resolve({ selectedModel: model }).shell).toMatchObject({
      thinking: "off",
    });
    expect(resolve({ selectedModel: model }).shell).not.toHaveProperty(
      "effort",
    );
  });

  it("omits think effort for models that expose no levels", () => {
    expect(
      resolve({
        selectedModel: { providerId: "acme", modelId: "acme-M3" },
        selectedEffort: "high",
      }).shell,
    ).not.toHaveProperty("effort");
  });

  it("keeps a failed turn settled as a failure after history reconciliation clears the snapshot error", () => {
    const presentation = resolve({
      snapshot: { ...idleChat, status: "idle", error: undefined },
      transcript: new TranscriptStore([
        createTranscriptCell({
          id: "terminal-error:turn-1:1",
          kind: "error",
          status: "failed",
          content: "Runtime failure",
          turnId: "turn-1",
          createdAtMs: 5,
        }),
      ]),
    });
    expect(presentation.activity).toMatchObject({
      phase: "error",
      errorSettled: true,
    });
  });
});

describe('next-message suggestion in the composer', () => {
  const promptSuggestion = 'Run the parser tests and fix any failures';

  it('offers the suggestion as the placeholder of an idle, empty composer', () => {
    expect(resolve({ promptSuggestion }).composer).toMatchObject({
      placeholder: promptSuggestion,
      promptSuggestion,
    });
  });

  it.each([
    ['a running turn', { snapshot: { ...idleChat, activeTurnId: 'turn-2' } }],
    ['a draft', { draftCharacterCount: 3 }],
    ['an attachment', { attachmentCount: 1 }],
    ['a pending permission', { activePermission: true }],
    ['a transient hint', { transientHint: 'Press Esc again to edit the latest message' }],
    ['a goal draft', { goalDraft: true }],
    ['the welcome surface', { surface: 'welcome' as const }],
    ['a side conversation', { sideConversation: { view: 'side' as const } }],
  ])('keeps the composer for its owner during %s', (_case, overrides) => {
    const composer = resolve({ promptSuggestion, ...overrides }).composer;

    expect(composer.promptSuggestion).toBeUndefined();
    expect(composer.placeholder).not.toBe(promptSuggestion);
  });
});
