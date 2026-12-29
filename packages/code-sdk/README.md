# `@softkr/auracode-sdk`

A TypeScript SDK for driving the local Aura Code (`aura`) agent programmatically from Node.js,
modeled after the [Codex TypeScript SDK](https://learn.chatgpt.com/docs/codex-sdk). Use it to run
Aura Code in CI/CD (fixes, reviews, code generation), embed it in internal tools or your own
agents, or orchestrate multi-turn conversations from code.

> [!NOTE]
>
> The SDK is in Phase 1 (`0.x`): the API may change between minor versions until `1.0`. It is
> versioned independently of the CLI; see [CHANGELOG.md](CHANGELOG.md).

## How it works

- Each `run()` / `runStreamed()` starts one
  `aura exec --output-format stream-json --input - --input-format json` process, writes the prompt
  to its stdin as `{"prompt": "..."}`, and closes stdin. **One run = one CLI process = one Turn.**
- A `Thread` only holds the Session id inside the SDK; later Turns continue the Session with
  `--session <id>`. The CLI's embedded runtime persists Sessions in its data directory, so a
  crashed host can resume a Thread from its id with `resumeThread`.
- The SDK consumes only the public `aura exec` contract (stdout JSONL plus exit code) and never
  reads runtime-internal data.
- No runtime dependencies. The package is ESM; its `exports` have `import` and `default`
  conditions and no separate CommonJS build. CommonJS callers can still `require()` it, because
  every Node.js version in the supported range loads ES modules through `require(esm)`.

## Installation and CLI resolution

The SDK does not depend on the CLI package, and neither is published to npm yet. Build and install
the SDK from your checkout, after installing the CLI as described in the
[installation guide](../../docs/installation.md):

```bash
cd /path/to/auracode/packages/code-sdk && bun run build
bun pm pack --destination /path/to/your-project
cd /path/to/your-project && bun add ./softkr-auracode-sdk-0.1.0.tgz   # or: npm install <same file>
```

Install the packed file, not the package directory: the directory links to a fake CLI used by the
SDK's own tests.

The SDK itself runs on Node.js or Bun. The CLI always runs on Bun, so `bun` must be on `PATH` when
your host process runs on Node.js.

The SDK looks for the CLI in this order:

1. The `bin` constructor option (an executable, a JS entry, or a command name on `PATH`).
2. An installed `@softkr/auracode` resolved from the SDK's own location. The SDK reads `bin.aura`
   from that `package.json` and runs the JS entry with Bun.
3. `aura` on `PATH`.

Set `resolveFromCwd: true` to also search the host's working directory, after the SDK-local package
and before `PATH`:

- `@softkr/auracode` resolved from `process.cwd()/package.json`.
- The nearest `node_modules/.bin/aura` found walking up from `process.cwd()`. The SDK prefers the JS
  entry behind the symlink or shim and runs it with Bun, so the CLI package name does not matter.

Leave `resolveFromCwd` off (the default) when the working directory may be untrusted, for example a
CI job checking out a pull request. A checkout can contain `node_modules/.bin/aura`, and the SDK
would execute it with the host environment. Pass `bin`, or install the CLI next to the SDK or on
`PATH`, instead.

The SDK never starts the CLI through a shell. On Windows, npm and pnpm `.cmd` / `.ps1` shims are
followed to the JS entry they run; this has not been tested with `aura` on Windows.

If a `.cmd` launcher is found but its JS entry cannot be determined, resolution fails with
`AuraNotFoundError`; pass the CLI's JS entry as `bin`.

Before the first run, each `Aura` instance runs `aura --version` once and caches the result. A
CLI older than `MIN_CLI_VERSION` (currently `0.6.3`) fails with `AuraVersionError`. Only
`major.minor.patch` is compared, so `0.6.3-preview.N` satisfies `0.6.3`.

### Compatibility

| `@softkr/auracode-sdk` | Aura Code CLI (`aura`)        | Node.js                       | Event `schemaVersion` |
| ---------------------- | ----------------------------- | ----------------------------- | --------------------- |
| `0.1.x`                | `>=0.6.3` (`MIN_CLI_VERSION`) | `>=22.19 <23 \|\| >=24.2 <27` | `1`                   |

The SDK and the CLI are released separately. Upgrading the SDK does not require upgrading the CLI
as long as the CLI meets `MIN_CLI_VERSION`. If the CLI ever emits a new event `schemaVersion`,
upgrade to an SDK release that supports it. The Node.js range applies to the SDK host process only.

## Quick start

```ts
import { Aura } from "@softkr/auracode-sdk";

const aura = new Aura({ dataDir: "/srv/aura-data" });
const thread = aura.startThread({
  cwd: "/path/to/repo",
  model: "my-provider/my-model",
  permission: "smart",
});

const turn = await thread.run("Diagnose and fix the failing CI job", {
  files: ["./ci.log"],
  timeoutMs: 10 * 60_000,
});
console.log(thread.id, turn.finalResponse, turn.usage);

// Continue the same Thread
await thread.run("Add unit tests for the fix");

// Resume an earlier Session
const resumed = aura.resumeThread("mvs_xxx", { cwd: "/path/to/repo" });
await resumed.run("Continue where you left off");
```

Streaming:

```ts
const { events } = await thread.runStreamed("Implement the plan");
for await (const event of events) {
  switch (event.type) {
    case "item.completed":
      console.log(event.item);
      break;
    case "turn.failed":
      console.error(event.status, event.error);
      break;
    default:
      // Newer CLIs may add event types; the SDK passes them through unchanged.
      break;
  }
}
```

## API

### `new Aura(options?)`

| Option           | Description                                                                                                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin`            | Explicit `aura` path or command name; skips package and `PATH` lookup                                                                                                          |
| `resolveFromCwd` | Also search `process.cwd()` for `@softkr/auracode` and for `node_modules/.bin/aura` in parent directories. Default `false`. See [CLI resolution](#installation-and-cli-resolution) |
| `dataDir`        | Data directory, passed to the CLI as the `AURA_DATA_DIR` environment variable                                                                                                |
| `env`            | Child process environment. **Replaces** `process.env` when set (no merge); defaults to `process.env`                                                                            |
| `configPath`     | Runtime config file, passed as `--config`                                                                                                                                        |

`env` replaces the environment entirely: passing only custom variables drops `PATH`, `HOME` and so
on, so the CLI may fail to find Node.js or tools, or to read its credentials. To add variables,
spread `process.env`:

```ts
const aura = new Aura({ env: { ...process.env, FOO: "bar" } });
```

### `startThread(options?)` / `resumeThread(id, options?)`

Thread options are passed to the CLI on every Turn of the Thread:

| Option               | CLI flag                                                                        |
| -------------------- | ------------------------------------------------------------------------------- |
| `cwd`                | `--cwd` (defaults to the host process working directory)                        |
| `model` / `effort`   | `--model` / `--effort`                                                          |
| `permission`         | `--permission`: `smart` / `full` / `off`                                        |
| `mode`               | `--mode`: `standard` / `lightweight`, only on the Turn that creates the Session |
| `promptMode`         | `--prompt-mode`: `tui` / `coding` / `work`                                      |
| `systemPrompt`       | `--system-prompt-file` (the SDK writes a temporary file)                        |
| `appendSystemPrompt` | `--append-system-prompt-file` (the SDK writes a temporary file)                 |

- `mode: 'lightweight'` is only valid for a new Thread; passing it to `resumeThread` throws
  `AuraInvocationError` immediately.
- There is no `ask` permission: headless runs cannot ask for approval. Aura Code's
  `smart` / `full` / `off` policies are not equivalent to Codex's OS-level sandbox modes, and the
  SDK does not map between them.
- `thread.id` becomes available once the first Turn emits its first event, even if that Turn fails.

### `thread.run(input, options?)` / `thread.runStreamed(input, options?)`

| Option      | Description                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `files`     | Attachments, `--file` (repeatable); relative paths resolve against `cwd`                                                                                                                                |
| `signal`    | `AbortSignal`; see [Cancellation](#cancellation-timeouts-and-process-cleanup)                                                                                                                           |
| `timeoutMs` | Passed to the CLI as `--timeout <n>ms`; the SDK force-stops the CLI at `timeoutMs + 90s` (60s CLI shutdown plus 30s startup slack). At most `MAX_TIMEOUT_MS` (about 24.8 days, a Node.js timer limit); larger values throw `AuraInvocationError` |
| `maxSteps`  | `--max-steps`                                                                                                                                                                                           |

- `run()` resolves only when the status is `succeeded`, with a `Turn` (`finalResponse`, normalized
  `items`, `usage`, `model`, `sessionId`, `turnId`, `durationMs` and the full `result`). Every other
  outcome rejects; see [Errors](#errors).
- `runStreamed()` yields the CLI events unchanged. `turn.failed` is an ordinary event; the iterator
  throws only for process or protocol failures. Breaking out of the loop cancels the Turn.
- A Thread runs one Turn at a time. A concurrent call throws `ThreadBusyError`; Turns are not queued.
- After breaking out of the iterator, or after a protocol error, the SDK sends the CLI a cancel
  signal. Until the process exits (about one second for a cooperating CLI, at most the CLI's 60
  second shutdown budget: SIGTERM, then SIGKILL), the Thread stays busy and further `run()` /
  `runStreamed()` calls throw `ThreadBusyError`. The `for await` loop you broke out of also waits
  for the process to exit.
- The prompt only travels over stdin, and system prompts through temporary files (mode `0600`).
  The files are removed before `run()` settles and before a `runStreamed()` iterator ends. If the
  host calls `process.exit()` during a Turn, the SDK's `exit` hook deletes those directories with
  `rmSync`. argv contains only SDK-generated flags, identifiers and paths.

### Events and items

Event types match the CLI: `exec.started`, `session.started` / `session.resumed`, `turn.started`,
`item.started` / `item.updated` / `item.completed`, `turn.completed`, `turn.failed` and
`exec.completed`. Every stdout line must be JSON with `schemaVersion === 1`; anything else is a
protocol error.

`Turn.items` are SDK-normalized items (`agent_message`, `reasoning`, `tool_call`):

- Items are merged by `item.id` without assuming any order (events of different items interleave);
  the list is in order of first appearance.
- While streaming, an `item.updated` identical to the previous snapshot of the same item is dropped.
  This applies to snapshots only, never to text deltas (`contentDelta`).
- Items without an `item.completed` when the Turn ends are marked `incomplete: true` (for example,
  a tool that was running when the Turn was cancelled).
- `tool_call.toolCall` is an `@experimental` `RawToolCall`: `status` is `string | number` (often an
  internal numeric enum) and `input` / `output` are tool-specific structures. Neither is covered by
  the compatibility promise.

`usage.totalTokens = inputTokens + outputTokens` and **excludes** `cacheReadTokens` /
`cacheWriteTokens`; `reasoningTokens` may overlap `outputTokens`.

## Errors

Every error extends `AuraError` and carries `exitCode`, `signal` and the last 64 KiB of the CLI
stderr (`stderr`, for diagnostics only).

When the CLI emits `exec.completed`, its `result.status` decides the error:

| `result.status`  | Error                                                                               |
| ---------------- | ----------------------------------------------------------------------------------- |
| `failed`         | `AuraRunError` with `category` from the result (`config` / `runtime` / `internal`) |
| `timeout`        | `AuraRunError` with `status === 'timeout'`                                         |
| `limit_exceeded` | `AuraRunError` with `status === 'limit_exceeded'`                                  |
| `cancelled`      | `AuraAbortError` with `name === 'AbortError'`                                      |

When the CLI exits without `exec.completed`, the exit code decides:

| Exit code                              | Error                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| `2` (invalid invocation)               | `AuraInvocationError`                                      |
| `3`                                    | `AuraRunError`, `status: 'failed'`, `category: 'config'`   |
| `4`                                    | `AuraRunError`, `status: 'failed'`, `category: 'runtime'`  |
| `6`                                    | `AuraRunError`, `status: 'timeout'`                        |
| `7`                                    | `AuraRunError`, `status: 'limit_exceeded'`                 |
| `70`                                   | `AuraRunError`, `status: 'failed'`, `category: 'internal'` |
| `130`                                  | `AuraAbortError`                                           |
| `141` (broken pipe)                    | `AuraProtocolError`                                        |
| `0` (success without a result)         | `AuraProtocolError`                                        |
| Any other code (e.g. `1`), or a signal | `AuraRunError`, `status: 'failed'`, `category: 'internal'` |

If the SDK itself cancelled the run (`signal`, or breaking out of `runStreamed()`), a missing
result is reported as `AuraAbortError` unless the CLI exited with `2`. If the SDK force-stopped the
CLI after `timeoutMs + 90s`, it is `AuraRunError` with `status === 'timeout'`.

Errors raised by the SDK itself:

| Source                                                                                                                | Error                  |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| An option the SDK rejects before starting the CLI                                                                     | `AuraInvocationError` |
| Non-JSON stdout or an event missing required fields                                                                   | `AuraProtocolError`   |
| No CLI found (includes the install command), or a found launcher whose JS entry cannot be determined (asks for `bin`) | `AuraNotFoundError`   |
| CLI older than `MIN_CLI_VERSION`, or an unsupported event `schemaVersion`                                             | `AuraVersionError`    |
| Concurrent Turn on the same Thread                                                                                    | `ThreadBusyError`      |

`AuraRunError` carries `result` (the full `ExecResult` when `exec.completed` was received),
`items`, `retryable` (from `result.error.retryable`) and `sessionId`; `AuraAbortError` also carries
`sessionId`. `sessionId` is set whenever the CLI emitted at least one event (or the Thread came from
`resumeThread`), even without `exec.completed`. The SDK never retries automatically, to avoid
replaying writes with unknown outcomes; call `resumeThread(error.sessionId)` to continue.

## Cancellation, timeouts and process cleanup

- When `signal` aborts, the SDK sends `SIGTERM`. The CLI treats `SIGTERM` the same way as `SIGINT`:
  it cancels the Turn, shuts the runtime down (budget 60 seconds), then writes `exec.completed`
  with status `cancelled`. If the process is still running after that budget, the SDK sends
  `SIGKILL`. It does not send `SIGINT`.
- **Ctrl+C.** The CLI stays in the host's process group, so Ctrl+C delivers `SIGINT` to the host and
  the CLI together. That `SIGINT` already starts the CLI's cancel path and consumes its one-shot
  `SIGINT` handler. If the host also aborts the `AbortSignal` from its own `SIGINT` handler, the
  SDK follows with `SIGTERM`, which the CLI still handles as a cancel (`SIGTERM` is a separate
  handler). A second `SIGINT` would take the default action and kill the CLI before it writes
  `exec.completed`. The README example below aborts on `SIGTERM`, which does not collide with
  Ctrl+C.
- `timeoutMs` is enforced by the CLI. The CLI starts that timer after its access check, session
  resolution and model selection, then ends the run with status `timeout` and may spend the same 60
  second shutdown budget before writing the result. The SDK's timer starts at spawn and force-stops
  the process at `timeoutMs + 90s` (60s shutdown plus 30s of startup slack).
- **Only normal host exits are covered**: when the host emits `exit` (the event loop drains or
  `process.exit()` is called), the SDK sends `SIGTERM` to any running CLI process, which the CLI
  treats as a cancel, and deletes temporary prompt directories with `rmSync`. A host killed by a
  signal such as `SIGTERM` or `SIGINT` does not emit `exit`, and its CLI processes keep running as
  orphans. The SDK installs no signal handlers and Phase 1 has no `close()` / `dispose()`. Hosts
  that need reliable cleanup should abort in-flight runs from their own signal handlers and wait
  for them, for example:

  ```ts
  const controller = new AbortController();
  process.once("SIGTERM", () => controller.abort());
  await thread
    .run(prompt, { signal: controller.signal })
    .catch(() => undefined);
  ```

- After the CLI exits, the SDK keeps reading stdout / stderr for at most about two seconds. If a
  grandchild process inherited and holds the pipes, the SDK closes them and settles the Turn from
  the events already received instead of waiting for the grandchild.
- An unconsumed `runStreamed()` stream still runs to completion and frees the Thread.

> [!WARNING]
>
> **Windows**: Node.js cannot deliver a catchable signal to a child process, so `SIGTERM` is a hard
> kill and the runtime may leave the Turn unfinished. Phase 1 only supports the hard kill; graceful
> cancellation needs a signal-independent cancel channel in the CLI.

## Concurrency and data directories

Concurrent `exec` processes sharing one data directory have had limited testing. Prefer a separate
`dataDir` per SDK instance (or per concurrent task), with authentication configured in that
directory beforehand.

## Not available in Phase 1

- `outputSchema` (not every model reliably follows the schema yet).
- Approval callbacks, steering a running Turn, continuing after an interrupt, and forking.

## 한국어

SDK는 Node.js에서 로컬의 Aura Code(`aura`)를 구동합니다. 아래는 이번 동작만 다루며, 전체 설명은 위의 영어 본문을 참고하세요.

### CLI 탐색

기본 순서:

1. 생성자 인자 `bin`(실행 파일, JS 진입점, 또는 `PATH`에 있는 명령 이름).
2. SDK 자체 위치에서 해석한 `@softkr/auracode`. SDK는 그 `bin.aura`를 읽어 Bun으로 해당 JS 진입점을 실행합니다.
3. `PATH`에 있는 `aura`.

`resolveFromCwd`의 기본값은 `false`입니다. `true`로 설정하면 SDK 로컬 설치 다음, `PATH` 이전에 호스트의 작업 디렉터리도 탐색합니다. 먼저 `process.cwd()/package.json`에서 `@softkr/auracode`를 해석한 뒤, `process.cwd()`에서 상위로 올라가며 가장 가까운 `node_modules/.bin/aura`(Windows에서는 `aura.cmd` / `aura.ps1`)를 찾습니다. 작업 디렉터리를 신뢰할 수 없을 때(예: CI가 체크아웃한 풀 리퀘스트)는 꺼 두세요. 체크아웃 내용에 `node_modules/.bin/aura`가 들어 있을 수 있고, SDK는 호스트 환경을 그대로 가진 채 그것을 실행합니다. 이런 경우에는 `bin`을 전달하거나 CLI를 SDK 옆 또는 `PATH`에 설치하세요.

SDK는 shell을 통해 CLI를 실행하지 않습니다. 요구하는 최소 CLI 버전은 `0.6.3`(`MIN_CLI_VERSION`)입니다. `major.minor.patch`만 비교하므로 `0.6.3-preview.N`은 `0.6.3`을 충족하는 것으로 봅니다.

### 취소, 시간 초과, 종료

- `AbortSignal`이 중단되면 SDK는 `SIGTERM`을 보냅니다. CLI는 `SIGTERM`을 `SIGINT`와 똑같이 취소로 처리합니다. 이번 턴을 끝내고 60초의 런타임 종료 예산 안에서 마무리한 뒤 `exec.completed`(`cancelled`)를 씁니다. 이 예산을 넘겨도 프로세스가 살아 있을 때에만 SDK가 `SIGKILL`을 보냅니다. SDK는 `SIGINT`를 보내지 않습니다.
- 터미널의 Ctrl+C는 프로세스 그룹 전체에 `SIGINT`를 보내므로, CLI의 일회성 `SIGINT` 처리 함수가 소모됩니다. 이 때문에 호스트도 `AbortSignal`을 중단하면, SDK가 이어서 보내는 `SIGTERM`은 여전히 CLI의 취소 경로를 탑니다. `SIGINT`를 한 번 더 보내면 CLI가 바로 종료되어 `exec.completed`를 쓸 틈이 없습니다.
- `timeoutMs`는 CLI가 접근 검사, 세션 해석, 모델 선택을 마친 뒤부터 측정합니다. SDK는 프로세스 시작부터 측정하며 `timeoutMs + 90s`(60초 종료 예산에 30초 시작 여유를 더한 값)에 강제 종료합니다.
- 호스트가 정상 종료하면(이벤트 루프가 비거나 `process.exit()` 호출) SDK는 아직 실행 중인 CLI에 `SIGTERM`을 보내고 `rmSync`로 임시 system prompt 디렉터리를 삭제합니다. 호스트가 `SIGTERM` / `SIGINT`로 종료되면 `exit`가 발생하지 않아 자식 프로세스가 남습니다. Windows의 `SIGTERM`은 강제 종료라서 정상적인 취소를 할 수 없습니다.

### 게시

`@softkr/auracode-sdk`는 이 저장소에서 처음으로 `private`가 아닌 작업 공간 패키지입니다. 패키지 디렉터리에서 바로 `npm publish`하지 마세요. `prepublishOnly`가 거부합니다. 최신 `main`에서 `bun run --filter @softkr/auracode-sdk release:check`를 실행한 다음, 그 명령이 출력한, 이미 검사를 마친 tarball을 게시하세요. `RELEASING.md`를 참고하세요.
