"""SDK errors. Mirrors ``packages/code-sdk/src/errors.ts``."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from .types import ExecResult, ThreadItem

#: Exit codes of ``aura exec`` (``AURA_CODE_EXEC_EXIT_CODES`` in the CLI).
AURA_EXEC_EXIT_CODES: dict[str, int] = {
    "success": 0,
    "invocation": 2,
    "config": 3,
    "runtime": 4,
    "timeout": 6,
    "limit": 7,
    "internal": 70,
    "cancelled": 130,
    "broken_pipe": 141,
}

AURA_INSTALL_HINT = (
    "git clone https://github.com/softkr/auracode.git && cd auracode && "
    "bun install && bun run build && cd dist && bun link"
)


class AuraError(Exception):
    """Base class for every error raised by the SDK."""

    def __init__(
        self,
        message: str,
        *,
        exit_code: int | None = None,
        stderr: str = "",
        session_id: str | None = None,
        result: ExecResult | None = None,
        items: Sequence[ThreadItem] = (),
    ) -> None:
        super().__init__(message)
        self.exit_code = exit_code
        #: Tail of the CLI stderr, for diagnostics only.
        self.stderr = stderr
        self.session_id = session_id
        self.result = result
        self.items: list[ThreadItem] = list(items)

    def __reduce__(self) -> tuple[Any, ...]:
        # The default reduce calls ``cls(*self.args)``, which breaks subclasses whose
        # ``__init__`` takes other arguments. Rebuild from ``args`` and restore the attributes.
        return (_restore_error, (type(self), self.args), self.__dict__)


def _restore_error(cls: type[AuraError], args: tuple[Any, ...]) -> AuraError:
    """Unpickles an ``AuraError`` without calling its ``__init__``."""
    return cls.__new__(cls, *args)


class AuraInvocationError(AuraError):
    """Invalid SDK options, or the CLI rejected the invocation (exit code 2)."""


class AuraRunError(AuraError):
    """The Turn ended with ``failed``, ``timeout`` or ``limit_exceeded``."""

    def __init__(self, message: str, *, status: str, category: str | None = None, **kw: Any):
        super().__init__(message, **kw)
        self.status = status
        self.category = category


class AuraAbortError(AuraError):
    """The Turn was cancelled."""


class AuraProtocolError(AuraError):
    """The CLI produced output the SDK cannot understand."""


class AuraNotFoundError(AuraError):
    """The ``aura`` CLI could not be found."""


class AuraVersionError(AuraError):
    """The CLI is too old or speaks an unsupported schema version."""


class ThreadBusyError(AuraError):
    """A Thread already has a Turn in progress."""

    def __init__(self, thread_id: str | None) -> None:
        super().__init__(f"Thread {thread_id or '(new)'} already has a Turn in progress.")


_STATUS_BY_EXIT_CODE: dict[int, tuple[str, str | None]] = {
    3: ("failed", "config"),
    4: ("failed", "runtime"),
    6: ("timeout", None),
    7: ("limit_exceeded", None),
    70: ("failed", "internal"),
}


def error_for_result(
    result: ExecResult, items: Sequence[ThreadItem], *, exit_code: int | None, stderr: str
) -> AuraError:
    common: dict[str, Any] = {
        "exit_code": exit_code,
        "stderr": stderr,
        "session_id": result["sessionId"],
        "result": result,
        "items": items,
    }
    if result["status"] == "cancelled":
        return AuraAbortError("The Aura run was cancelled.", **common)
    status = "failed" if result["status"] == "succeeded" else result["status"]
    error: Any = result.get("error")
    if not isinstance(error, dict):
        error = {}
    message = error.get("message")
    reason = message if isinstance(message, str) and message else f"status {result['status']}"
    category = error.get("category")
    if not isinstance(category, str):
        category = None
    return AuraRunError(
        f"The Aura run ended with {status}: {reason}", status=status, category=category, **common
    )


def error_for_exit(
    *,
    exit_code: int | None,
    stderr: str,
    items: Sequence[ThreadItem],
    session_id: str | None,
    timed_out: bool = False,
) -> AuraError:
    """Maps a CLI exit without ``exec.completed`` to an error. ``timed_out`` means the SDK's
    ``timeout_ms`` backstop killed the CLI, which is a timeout and not a cancellation."""
    lines = [line.strip() for line in stderr.splitlines() if line.strip()]
    reason = lines[-1] if lines else f"exit code {exit_code}"
    common: dict[str, Any] = {
        "exit_code": exit_code,
        "stderr": stderr,
        "items": items,
        "session_id": session_id,
    }
    if timed_out:
        return AuraRunError(
            "The Aura run exceeded timeout_ms and was force-stopped by the SDK.",
            status="timeout",
            **common,
        )
    if exit_code == AURA_EXEC_EXIT_CODES["invocation"]:
        return AuraInvocationError(f"aura rejected the invocation: {reason}", **common)
    if exit_code == AURA_EXEC_EXIT_CODES["cancelled"] or (exit_code is not None and exit_code < 0):
        return AuraAbortError("The Aura run was cancelled.", **common)
    if exit_code == AURA_EXEC_EXIT_CODES["broken_pipe"]:
        return AuraProtocolError(f"aura reported a broken output pipe: {reason}", **common)
    if exit_code == 0:
        return AuraProtocolError("aura exited without emitting exec.completed.", **common)
    status, category = _STATUS_BY_EXIT_CODE.get(exit_code or -1, ("failed", "internal"))
    return AuraRunError(
        f"The Aura run ended without a result: {reason}",
        status=status,
        category=category,
        **common,
    )
