# auracode-sdk

Python SDK for driving the local [Aura Code](https://github.com/softkr/auracode) agent (`aura`).

It mirrors the TypeScript SDK
[`@softkr/auracode-sdk`](https://github.com/softkr/auracode/tree/main/packages/code-sdk): every Turn runs
`aura exec --output-format=stream-json` and continues the Session with `--session`.

## Requirements

- Python 3.10+
- The `aura` CLI (0.6.3 or newer) and Bun 1.5.0 or newer; see the
  [installation guide](https://github.com/softkr/auracode/blob/main/docs/installation.md)

## Install

Install it from your checkout. It is not published to PyPI.

```bash
pip install /path/to/auracode/packages/code-sdk-python   # or: uv add <same path>
```

Import it as `auracode`.

The CLI is found from `AuraOptions(bin=...)`, then the `AURA_BIN` environment variable,
then `PATH`. The SDK never starts it through a shell; the JS entry runs with Bun. On Windows, the
launcher written by npm / pnpm is followed to the JS entry it runs; an unrecognized `.cmd` file is
rejected, and you can pass the JS entry as `bin`.

## Quick start

```python
import asyncio
from auracode import Aura, ThreadOptions


async def main() -> None:
    client = Aura()
    thread = client.start_thread(ThreadOptions(cwd=".", permission="smart"))

    turn = await thread.run("Summarize this repository in one sentence.")
    print(turn.final_response, turn.usage)

    # Same Session, next Turn.
    turn = await thread.run("Now list its top-level directories.")

    # Persist thread.id and continue later, in the same workspace.
    later = client.resume_thread(thread.id, ThreadOptions(cwd="."))
    print((await later.run("What did I ask first?")).final_response)


asyncio.run(main())
```

### Resuming a Session

A Session belongs to the workspace it was created in. Pass the same `cwd` to `resume_thread()`;
when `cwd` is omitted, the current working directory at that call is used. A Thread pins its
`cwd` when it is created, so a later `os.chdir()` does not affect it. A different workspace fails with
`AuraRunError` ("Session ... belongs to workspace ..."), and retrying does not help.

```python
thread = client.start_thread(ThreadOptions(cwd="/path/to/project"))
await thread.run("...")
later = client.resume_thread(thread.id, ThreadOptions(cwd="/path/to/project"))
```

### Streaming

```python
streamed = await thread.run_streamed("Fix the failing test.")
async for event in streamed:
    item = event.get("item")
    if item and item["type"] == "agent_message":
        # Text deltas arrive on item.started as well as item.updated.
        print(item.get("contentDelta", ""), end="")
    elif event["type"] == "turn.failed":
        print("failed:", event.get("error"))
```

Events are the CLI's stream-json events, passed through unchanged (unknown types included),
with one exception: an `item.updated` snapshot (no `contentDelta`) identical to the previous
snapshot of the same item is skipped. Text deltas are never skipped. `turn.failed` is an ordinary
event; iteration raises only for process or protocol failures.

### Cancellation

- `streamed.cancel()` sends SIGTERM, the CLI's cancel signal; the stream ends with the CLI's
  final events. SIGTERM is used instead of SIGINT because Ctrl+C in a terminal already sends
  SIGINT to the CLI, and a second SIGINT would skip its graceful shutdown.
- Leaving the `async for` early (`break` or an exception in the loop body), or cancelling the
  task running `thread.run()`, stops the CLI: SIGTERM, then SIGKILL if it is still running after
  the CLI's 60 second shutdown budget. The next Turn on the same Thread waits for that shutdown
  instead of raising `ThreadBusyError`; `async with streamed:` or `await streamed.aclose()`
  stops it deterministically. On Windows, cancellation stops the CLI immediately.
- `RunOptions(timeout_ms=...)` is enforced by the CLI. If the CLI is still running 90 seconds
  after `timeout_ms` (its shutdown budget plus startup time), the SDK kills it and raises
  `AuraRunError` with `status="timeout"`.
- `exec.completed` ends the Turn. A CLI that keeps running afterwards is stopped after 5 seconds,
  and a background process that inherited the CLI's output does not keep the Turn open.

### Blocking API

```python
from auracode import SyncAura

with SyncAura() as client:
    thread = client.start_thread()
    print(thread.run("hello").final_response)
    for event in thread.run_streamed("again"):
        print(event["type"])
```

The blocking API runs its own event loop, so it cannot be used where a loop is already running,
such as a Jupyter notebook or an `async def` function. Use the async API with `await` there.

## Options

| Object | Fields |
| --- | --- |
| `AuraOptions` | `bin`, `data_dir` (`AURA_DATA_DIR`), `env` (replaces `os.environ`; values hidden in `repr()`), `config_path` |
| `ThreadOptions` | `cwd`, `model` (`provider/model`), `effort`, `permission` (`smart`/`full`/`off`), `mode`, `prompt_mode`, `system_prompt`, `append_system_prompt` |
| `RunOptions` | `files`, `timeout_ms`, `max_steps` |

## Errors

All errors subclass `AuraError` (with `exit_code`, `stderr`, `session_id`, `result`, `items`):
`AuraNotFoundError`, `AuraVersionError`, `AuraInvocationError`, `AuraRunError`
(`status`, `category`), `AuraAbortError`, `AuraProtocolError`, `ThreadBusyError`.
Errors can be pickled, for example to return them from a `ProcessPoolExecutor` worker.

## Limitations

Each Turn is a separate process, so interactive permission prompts (`permission="ask"`) and
custom in-process tools are not supported yet. A long-lived ACP transport is planned.

## Development

```bash
uv sync
uv run pytest
uv run ruff check . && uv run ruff format --check . && uv run mypy
```

End-to-end tests against a real CLI and model are opt-in:
`AURA_SDK_E2E=1 AURA_BIN=/path/to/aura uv run pytest -m e2e`.

Release notes are in
[CHANGELOG.md](https://github.com/softkr/auracode/blob/main/packages/code-sdk-python/CHANGELOG.md);
maintainers publish with
[RELEASING.md](https://github.com/softkr/auracode/blob/main/packages/code-sdk-python/RELEASING.md).

## License

MIT
