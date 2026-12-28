# Source boundaries

`TUI / exec / ACP → CliService → local Applications → Session / Turn / Agent services → Pi / model providers / local tools`.

- `packages/tui` owns terminal interaction and the headless and ACP adapters.
- `packages/local-runtime-v2/src/local` is the in-process product entry point. Session query views and queue contracts derive from local service types and converters.
- `packages/local-runtime-v2/src/application` handles sessions, queues, and interactions.
- `packages/protocol/src/local.ts` contains CLI data structures; `runtime.ts` contains agent configuration and events. Neither includes RPC envelopes, service routing, authentication headers, or an IDL generation chain. Some numeric enums preserve compatibility with existing saved sessions.
- `packages/local-runtime` supplies reused host facilities such as databases, file tools, permissions, and storage. Historical readers only read old session files; they do not proxy to a daemon or fall back to a legacy executor.
- `third_party/pi-mono` supplies agent, model-protocol, and terminal infrastructure. `third_party/sandbox-runtime` retains the actual sandbox fork, native helpers, and corresponding source.

`@mavis/*` names identify private workspace packages in this repository. The build resolves their source directly rather than downloading them from an internal registry. These packages are not independently published npm APIs.

TUI delegation uses the current runtime task services. Legacy queue, lock-owner and run-location files retain only the types consumed by shared adapters; V2 owns their execution and persistence.

`release/public-source.json` explicitly lists delivered files. `check:source` checks that inventory, canonical root license text, internal addresses, retired modules, obvious credentials, and workspace exports. `check:standalone` separately checks the actual build dependency graph. New files require explicit inventory updates; absence from the bundle alone does not make source suitable for publication.

## Providers, runtime, and tool integration

The TUI uses the same runtime through local applications and services. There is no vendor account sign-in and no telemetry. Models come from API-key providers or ChatGPT (Codex) sign-in; remote MCP servers have their own OAuth sign-in.

The runtime is Bun. `packages/shared/src/sqlite-driver.ts` adapts `bun:sqlite` to the subset of the `better-sqlite3` interface that the storage code uses.

Headless model overrides are passed to a read-only provider check so a run fails early when no usable provider is configured. The check does not change global configuration or the session model; execution still uses the existing model resolver, permissions, and tools.
