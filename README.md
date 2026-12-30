<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/wordmark-light.svg">
    <img src="docs/assets/wordmark-light.svg" alt="Aura Code" width="180">
  </picture>
</p>

<h1 align="center">Aura Code</h1>
<p align="center">Open-source agentic coding harness and local runtime — terminal TUI, headless CLI, TypeScript &amp; Python SDKs, ACP server, and the Bunny multi-workline coordinator.</p>
<p align="center">
  <a href="#quick-start"><strong>Install</strong></a> ·
  <a href="#core-capabilities">Capabilities</a> ·
  <a href="#programmatic-surfaces-cli-sdks-and-acp">SDKs &amp; ACP</a> ·
  <a href="#bunny-coordinator-preview">Bunny (Preview)</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>
<p align="center"><strong>English</strong> · <a href="README_KO.md">한국어</a></p>
<p align="center">
  <img src="docs/assets/source-preview.svg" alt="Source preview">
  <img src="docs/assets/bun.svg" alt="Runtime: Bun 1.5.0 or later">
  <a href="LICENSE-STATUS.md"><img src="docs/assets/license.svg" alt="First-party default license: MIT"></a>
</p>

<p align="center">
  <img src="docs/assets/tui.svg" alt="Aura Code at work: finished steps in a table, the reply, a task list, and the prompt" width="840">
</p>

**Aura Code (`aura`, v0.9.0)** pairs an interactive terminal coding agent with an in-process agentic runtime. Bring your own API key across OpenAI, Anthropic, and Google Gemini protocols—from an interactive terminal, CI pipelines, TypeScript and Python applications, or Agent Client Protocol (ACP) editors. It runs on [Bun](https://bun.sh).

Aura Code needs no vendor account and sends no telemetry. Models come from the API-key providers you configure or from ChatGPT (Codex) sign-in, web search works without an account, and [MCP servers and GitHub plugins](docs/examples.md#6-add-more-services) add the rest. Third-party origins and licenses are listed in [Third-party notices](THIRD_PARTY_NOTICES.md).

| Pillar | What ships in this repository |
| --- | --- |
| **Bunny Coordinator (Preview)** | Long-lived "AI Chief" main conversation backed by a SQLite working-state ledger, segment compaction, parallel **Spaces** (`/space`), delegated **Assignments**, and a deliverable browser (`/library`). |
| **PTC & Context Engineering** | Default-on QuickJS WebAssembly tool orchestration (`run_code`), session `store` / `load`, reusable scripts, and cache-friendly auto-compaction that preserves working commands and dead ends. |
| **Multi-Surface Runtime** | Interactive terminal TUI (`aura`), headless CI runner (`aura exec` & `exec review`), [TypeScript](packages/code-sdk/README.md) & [Python](packages/code-sdk-python/README.md) SDKs, and an ACP editor server (`aura acp`). |
| **Open Models, MCP & Sandbox** | 4-protocol BYOK (OpenAI, Anthropic, Gemini), multimodal media budgeting, remote MCP OAuth + `tool_search`, Plugin V1 + Hooks, headless Chrome `run_script`, and OS sandboxing. |

<p align="center"><a href="docs/architecture.md">Explore the runtime architecture →</a> · <a href="packages/tui/CHANGELOG.md">What's new →</a></p>

## Core capabilities

### A calm terminal

- **Quick to appear**: `aura` draws its welcome screen before the app has finished loading, from the second start on. Keys typed meanwhile go to the prompt. This needs a terminal with true color.
- **Easy on the eyes**: The default colors come from Korean ceramics: porcelain, celadon, ochre, and cobalt, with no neon and no pure white. Each tool step is one row with what was done, to what, and the numbers.
- **Little motion**: Instead of a spinner, a soft light moves slowly along the line above the prompt while a turn runs. `tui.motion: off` in `config.yaml` keeps it still. See [First screen, colors and motion](docs/tui-capabilities.md#first-screen-colors-and-motion).

### Agentic harness & Programmatic Tool Calling (PTC)

- **Default-on QuickJS tool orchestration (`run_code`)**: Instead of round-tripping one tool call per turn, the agent writes sandboxed JavaScript programs in an embedded QuickJS WebAssembly worker to batch parallel `read`, `grep`, `glob`, and `web_fetch` calls, filter large outputs locally, and return compact structured results into model context. Optional session-local `store` / `load` (`beta.ptcStore`) and reusable scripts (`beta.ptcScripts`) keep multi-step state out of prompt history; pass `--no-ptc` for direct tool calls.
- **Cache-friendly context engineering**: Token-budgeted auto-compaction (`compactionTriggerAt`, dedicated `compaction.model`, and BYOK prompt-cache prefix reuse) summarizes long trajectories while retaining copy-ready commands and ruled-out dead ends. Inspect and reshape history anytime with `/context`, `/compact`, `/fork`, and `/rewind`.
- **Resilient long-horizon turns**: Unified retry budgets honor `Retry-After` and rate-limit reset headers, recover interrupted streams, detect repetition loops, and automatically retry turns that exhaust output budgets during reasoning.

### Multi-agent execution, side questions & Bunny coordinator

- **Subagents & 24-hour background work**: Delegate bounded exploration, implementation, or verification to built-in (`explore`, `worker`, `verifier`), custom, or Plugin-defined subagents. Run background shell commands with `timeout_ms` up to 24 hours (`86400000` ms) and inspect live progress via `/tasks`.
- **Concurrent side questions (`/btw`)**: Ask a side question from the latest committed session boundary while a long turn is still running—available in both the interactive TUI (`/btw`) and ACP editors (`aura/session/btw`) without interrupting or polluting the main conversation.
- **Plan, Review & Autonomous Goal Mode**: Toggle Plan Mode (`Shift+Tab` / `/plan`, full view via `Ctrl+O`), audit local diffs with `/review` or `aura exec review`, run bounded multi-turn objectives with `/goal` token budgets, and pair an optional second model for architectural checks in source/test builds (`/advisor` / `--advisor`).
- **Bunny coordinator (Preview)**: Open-sourced multi-workline AI Chief runtime (`packages/local-runtime-v2/src/service/bunny`) featuring a persistent SQLite working-state ledger, segment compaction, **Spaces** worklines (`/space`), delegated **Assignments**, and a delivered-artifact browser (`/library`).

### Open model ecosystem, multimodal inputs & extensibility

- **4-protocol BYOK**: Connect third-party and self-hosted endpoints speaking `anthropic-messages`, `openai-completions`, `openai-responses`, or native `google-generative-ai` (Gemini), with multi-key rotation (`options.apiKeys`) and custom relay headers.
- **Multimodal & media budgeting**: Process images, PDFs, audio, and video on models that declare support, backed by unified `requestMedia` encoding limits and automatic oversized-request (HTTP 413) fallback recovery.
- **Remote MCP OAuth & progressive tool disclosure**: Authorize OAuth-protected MCP servers via `/mcp` or `aura mcp login <name>` (including `--project` `.mcp.json` servers, local `--plugin` servers, and `--no-browser` URL paste-back over SSH). A project's `.mcp.json` servers stay off until you approve them with `aura mcp trust`. Catalogs exceeding 64 MCP tools load schemas on demand through `tool_search`.
- **Plugin V1, Hooks & OS sandboxing**: Install Plugins from GitHub with `aura plugin add <url>` or use local ones ([Plugin V1 specification](docs/plugins/package-format-v1.md), public JSON Schemas, and `bun run check:plugin`), synchronous lifecycle [Hooks](docs/hooks.md), controlled-tab headless Chrome automation (`run_script`), recoverable trash-delete guardrails, and native OS sandboxing (`third_party/sandbox-runtime`).

See [capabilities and service boundaries](docs/tui-capabilities.md) for what needs network access.

## Programmatic surfaces: CLI, SDKs, and ACP

Every surface drives the same local runtime and persisted session store (`~/.aura` by default, or `~/.aura-<name>` with `--profile <name>` / `AURA_PROFILE`).

| Surface | Entry point | Best for |
| --- | --- | --- |
| **Interactive TUI** | `aura [prompt]` | Daily terminal coding, plan/diff review, interactive permissions, `/btw`, and session management. |
| **Headless CLI** | `aura exec [prompt]` | CI pipelines, shell automation, structured `--output-schema` runs, and batch evaluations. |
| **Headless Diff Review** | `aura exec review` | Automated code review of staged, unstaged, and untracked local changes. |
| **TypeScript SDK** | [packages/code-sdk](packages/code-sdk/README.md) | Embed `aura` in Node.js or Bun services, CI bots, or orchestrators with zero runtime dependencies. |
| **Python SDK** | [packages/code-sdk-python](packages/code-sdk-python/README.md) | Drive multi-turn async (`Aura`) or blocking (`SyncAura`) threads from Python 3.10+ workflows. |
| **ACP Server** | `aura acp` | Connect editors and clients supporting Agent Client Protocol (Zed, JetBrains, Neovim, and others). |

The SDKs are not published to npm or PyPI yet; install them from your checkout as described in their READMEs.

<details>
<summary><strong>TypeScript SDK example</strong></summary>

```ts
import { Aura } from "@softkr/auracode-sdk";

const aura = new Aura();
const thread = aura.startThread({
  cwd: "/path/to/repo",
  permission: "smart",
});

const turn = await thread.run("Diagnose and fix the failing test suite", {
  files: ["./ci.log"],
  timeoutMs: 10 * 60_000,
});
console.log(thread.id, turn.finalResponse, turn.usage);
```

See [packages/code-sdk/README.md](packages/code-sdk/README.md) for streaming (`runStreamed`), thread resumption (`resumeThread`), and CLI binary resolution.

</details>

<details>
<summary><strong>Python SDK example</strong></summary>

```python
import asyncio
from auracode import Aura, ThreadOptions


async def main() -> None:
    client = Aura()
    thread = client.start_thread(ThreadOptions(cwd=".", permission="smart"))

    turn = await thread.run("Summarize this repository in one sentence.")
    print(turn.final_response, turn.usage)

    # Resume the same workspace session later by thread.id
    resumed = client.resume_thread(thread.id, ThreadOptions(cwd="."))
    print((await resumed.run("List its top-level packages.")).final_response)


asyncio.run(main())
```

A synchronous `SyncAura` client and `run_streamed()` async generator are also included; see [packages/code-sdk-python/README.md](packages/code-sdk-python/README.md).

</details>

<details>
<summary><strong>Headless CLI &amp; ACP examples</strong></summary>

```bash
# Headless JSON streaming or schema-constrained output in CI
aura exec --cwd /path/to/repo --permission smart --output-format stream-json "Fix lint errors"

# Automated review of uncommitted workspace changes
aura exec review --cwd /path/to/repo -o review-report.md

# ACP server over stdio, started by your editor
aura acp
```

`aura acp` supports `--profile <name>`, `contextWindow` configuration and usage reporting, structured `models` catalogs with `session/set_model`, and concurrent `aura/session/btw` side questions.

</details>

## Quick start

### 1. Install Aura Code

You need Git and **Bun 1.5.0 or later** on macOS or Linux. Windows source builds exist but have not been tested with Bun.

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install
bun run build
(cd dist && bun link)
```

`bun link` puts the `aura` command into Bun's global `bin` directory, which must be on your `PATH`. The command runs the build in your checkout, so keep the directory. Verify the installation:

```bash
aura --version
aura --help
```

On macOS, `bun run deploy:mac` instead installs a standalone copy that does not depend on the checkout. [GitHub Releases](https://github.com/softkr/auracode/releases) also carry a prebuilt archive.

There is no published npm package or installer. Do not install `aura-code` from npm: that name belongs to an unrelated project. See the [installation guide](docs/installation.md) for details.

### 2. Add an API key

Start `aura` and open `/provider`: choose a known provider or add your own endpoint. `/login` signs in with ChatGPT (Codex) instead of an API key. It adds only the newest GPT version your account offers. `/model` switches models or thinking effort. To add a provider from the shell instead, see below.

User data lives in `~/.aura` (`~/.aura-<profile>` when `--profile <profile>` or `AURA_PROFILE` is selected). `AURA_DATA_DIR` or `MAVIS_DATA_DIR` can override it. See [Configuration and data](docs/installation.md#configuration-and-data) before locating or removing configuration and sessions.

<details>
<summary><strong>Use your own API key (BYOK: OpenAI, Anthropic, or Google Gemini)</strong></summary>

Set `AURA_PROVIDER_API_KEY` in your current shell, then add a provider. Replace the example URL, API format, and model name with your provider's values:

```bash
aura provider add --name my-provider --base-url https://example.com/v1 \
  --api-format openai-completions --model my-model \
  --api-key-env AURA_PROVIDER_API_KEY --use
aura
```

For a known provider such as `https://api.anthropic.com` or `https://api.deepseek.com`, omit `--api-format` and `--model`: the URL and key are enough, and `/model` lists the newest model of each family as of your installed release.

Supported `--api-format` protocols: `openai-completions`, `openai-responses`, `anthropic-messages`, and `google-generative-ai`.

`--use` tests the first listed model before saving and selecting it; a failed connection test saves nothing. Omit `--use` to save without testing or changing the default model. For custom or local models, add `--context-limit 32768 --output-limit 4096` (positive safe integers applied to every repeated `--model`) and `--support-image` when applicable. Inspect configured limits with `aura provider list --json`. See the [model examples](docs/examples.md#2-choose-your-own-model) for environment setup, connection checks, and single-run `--model` overrides.

Providers added this way are stored under `custom_provider` in the active profile's `config.yaml` (including optional multi-key rotation via `options.apiKeys`). Relays requiring `Authorization: Bearer` on an Anthropic-compatible endpoint can configure custom headers in `config.yaml`; see [Third-party relays and custom auth headers](docs/examples.md#third-party-relays-and-custom-auth-headers).

</details>

### 3. Work in your project

Open any repository and launch the interactive TUI, or pass an initial task directly:

```bash
cd /path/to/your/project
aura "Find a failing test, fix the implementation, and run the relevant tests."
```

Run `aura init .` to analyze the codebase and generate project guidance in `AGENTS.md`. Resume work later with `aura --continue` (latest workspace session) or `aura --session` (interactive picker).

| Action | Shortcut / Command |
| --- | --- |
| Send a message or steer the running turn | `Enter` (or `/steer <message>`) |
| Queue a follow-up while a turn is running | `Alt+Enter` |
| Ask a concurrent side question without interrupting | `/btw <question>` |
| Reference a workspace file or directory | `@` |
| Toggle Plan Mode / review full plan | `Shift+Tab` (`Ctrl+O` in Plan Review) |
| Switch permission modes (`ask`, `auto`, `full`) | `Alt+M` (or `/permission`) |
| Start without permission prompts, for this run only | `aura --dangerously-skip-permissions` |
| Review local git changes / manage Goal or Tasks | `/review` · `/goal` · `/tasks` |
| Inspect context, compact, fork, or rewind history | `/context` · `/compact` · `/fork` · `/rewind` |
| Manage models, MCP servers, plugins, and preferences | `/model` · `/mcp` · `/plugins` · `/settings` |
| Interrupt a running task or close a panel | `Esc` |

<details>
<summary><strong>Lightweight conversational mode &amp; interactive starter examples</strong></summary>

**Lightweight conversations (`--mode lightweight`)**: For quick Q&A without workspace context or tool schemas, start a new root session with `aura --mode lightweight "Explain how DNS caching works."` or `aura exec --mode lightweight "Summarize the CAP theorem."` Lightweight mode omits workspace instructions, Skills, memory blocks, MCP schemas, and local file tools. Session mode is fixed at creation (cannot combine with `--session` or `--continue`; subagents, `/compact`, and ACP remain standard).

**Hands-on Pocket Pet example**: Build a zero-dependency browser focus companion in two prompts:

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
node examples/pocket-pet/setup.mjs ../my-pocket-pet
cd ../my-pocket-pet && node serve.mjs
```

Open `http://127.0.0.1:4173` (or preview the finished app directly from this checkout with `node examples/pocket-pet/serve.mjs finished` and `?demo=1`). Asking the CLI to edit code requires a configured API key; model calls may incur charges.

[Pocket Pet walkthrough](examples/pocket-pet) · [Small code-repair example](examples/clamp) · [Models, search, and MCP examples](docs/examples.md)

</details>

## Bunny coordinator (Preview)

This repository includes the source of **Bunny**, Aura Code's long-horizon coordinator agent ("AI Chief"), in `packages/local-runtime-v2/src/service/bunny` and `packages/tui/src/tui/features/bunny`. Rather than scattering context across isolated chat threads, Bunny maintains one continuous main conversation backed by:

- **Working-state ledger & segment compaction**: Persists spaces, active objectives, and task state in a dedicated SQLite store (`bunny-store`) while compacting older conversation segments in place.
- **Spaces & delegated Assignments**: Organizes parallel workstreams into Spaces, dispatches long-running implementation tasks in the background, and verifies deliverables with read-only helper subagents (`explore` and `verifier`).
- **Dedicated TUI workflow**: Switch or clear the active workline with `/space [query | clear]`, browse delivered files and jump to the producing task session with `/library`, inspect running tasks via `/tasks`, and start a fresh conversation segment in place with `/new-bunny [message]`.

**Trying Bunny**: Bunny is off by default. Opt into its main conversation in the interactive TUI with:

```bash
AURA_TUI_DEFAULT_AGENT=bunny aura
```

## Architecture and source build

`TUI / exec / ACP → CliService → Local Applications → Session / Turn / Bunny / Agent Services → Pi / Model Providers / Sandboxed Tools`

| Path | Role in this distribution |
| --- | --- |
| `packages/tui` | Interactive terminal UI, headless `aura exec` / `exec review`, and `aura acp` server. |
| `packages/local-runtime-v2` | In-process session, queue, turn, compaction, memory, and Bunny coordinator services. |
| `packages/harness` & `packages/agent-core` | Agent execution loop, prompt assembly, token accounting, cache breakpoints, and stream recovery. |
| `packages/agent-modules/*` | Modular runtime capabilities: `context-manager`, `mcp`, `permission`, `plugin-hooks`, `skills`, `goal`, `cron`, `background-task`, `runaway-guard`, `system-reminder`, `session-report`, `conversation-contract`. |
| `packages/agent-tools` & `packages/browser-core` | File/search/bash tools, QuickJS PTC `run_code` sandbox host, and controlled-tab headless Chrome automation. |
| `packages/local-runtime` | SQLite storage (`bun:sqlite`), permissions, and channel bridges. |
| `packages/code-sdk`, `packages/code-sdk-python` | TypeScript SDK and Python SDK. |
| `third_party/pi-mono` & `third_party/sandbox-runtime` | Vendored model/TUI foundation and cross-platform OS sandbox runtime with native integrity checks. |

### Develop from source

[Quick start](#quick-start) already builds from source. While editing, rebuild and run the checkout directly:

```bash
bun install --frozen-lockfile
bun run build
bun run aura
```

On Windows, keep the checkout on a local NTFS volume outside cloud-synced folders and run `bun scripts/check-windows-source-location.mjs` before `bun install`.

This repository tracks **0.9.0** (`package.json` and `packages/tui/package.json`). See [architecture boundaries](docs/architecture.md).

## Uninstall

Close running Aura Code sessions (including editor ACP integrations), remove the command, then delete the checkout you cloned after saving any work in it:

```bash
cd /path/to/auracode/dist && bun unlink
```

<details>
<summary><strong>Optional: delete local user data</strong></summary>

Uninstalling leaves user data in place. The default directory is `~/.aura`; it holds your settings, keys, and sessions. Confirm your active data directory via [Configuration and data](docs/installation.md#configuration-and-data) and back up anything you need. For the default directory only:

```bash
# macOS / Linux / WSL — permanently deletes default user data
rm -rf -- "$HOME/.aura"
```

Named profiles use `~/.aura-<profile>`, and `AURA_DATA_DIR` / `MAVIS_DATA_DIR` select custom paths. Delete only specific directories you intend to discard (never use wildcards).

</details>

## Documentation and contributing

- **Guides**: [Installation and updates](docs/installation.md) · [Examples](docs/examples.md) · [TUI changelog](packages/tui/CHANGELOG.md) · [TUI status line](packages/tui/docs/status-line-config.md)
- **Extensibility**: [Authoring a Plugin](docs/plugins/README.md) · [Plugin V1 package format](docs/plugins/package-format-v1.md) · [Hook messages](docs/hooks.md)
- **SDKs & ACP**: [TypeScript SDK](packages/code-sdk/README.md) · [Python SDK](packages/code-sdk-python/README.md)
- **Project & governance**: [All documentation](docs/README.md) · [Architecture](docs/architecture.md) · [Capabilities & privacy boundaries](docs/tui-capabilities.md) · [Contributor guide](CONTRIBUTING.md) · [Security policy](SECURITY.md)

English is the primary documentation language. The [Korean README](README_KO.md) mirrors this page.

For now, code and documentation pull requests are accepted only from repository collaborators. If you are not a collaborator but have an idea or proposal, please [open an issue](https://github.com/softkr/auracode/issues/new/choose) so we can discuss it. Remove secrets, account details, and private project content from reports.

## Feedback and contact

Use [GitHub Issues](https://github.com/softkr/auracode/issues/new/choose) for bug reports, feature requests, and questions about Aura Code. Include `aura --version`, your entry surface, and a minimal reproduction. Remove credentials and private project content. Report vulnerabilities privately as described in [Security](SECURITY.md).

## License

First-party code defaults to [MIT](LICENSE). Existing file-level and package-level licenses remain in place. See [third-party notices](THIRD_PARTY_NOTICES.md) and [license status](LICENSE-STATUS.md) for dependencies and assets.
