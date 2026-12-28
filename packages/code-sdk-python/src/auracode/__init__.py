"""Python SDK for driving the local Aura Code (``aura``) agent."""

from .client import Aura
from .errors import (
    AURA_EXEC_EXIT_CODES,
    AuraAbortError,
    AuraError,
    AuraInvocationError,
    AuraNotFoundError,
    AuraProtocolError,
    AuraRunError,
    AuraVersionError,
    ThreadBusyError,
)
from .sync import SyncAura, SyncThread
from .thread import StreamedTurn, Thread
from .types import (
    AgentMessageItem,
    AuraOptions,
    ExecError,
    ExecItem,
    ExecResult,
    ModelIdentity,
    ReasoningItem,
    RunOptions,
    ThreadEvent,
    ThreadItem,
    ThreadOptions,
    ToolCallItem,
    Turn,
    Usage,
)

__version__ = "0.1.1"

__all__ = [
    "AURA_EXEC_EXIT_CODES",
    "AgentMessageItem",
    "Aura",
    "AuraAbortError",
    "AuraError",
    "AuraInvocationError",
    "AuraNotFoundError",
    "AuraOptions",
    "AuraProtocolError",
    "AuraRunError",
    "AuraVersionError",
    "ExecError",
    "ExecItem",
    "ExecResult",
    "ModelIdentity",
    "ReasoningItem",
    "RunOptions",
    "StreamedTurn",
    "SyncAura",
    "SyncThread",
    "Thread",
    "ThreadBusyError",
    "ThreadEvent",
    "ThreadItem",
    "ThreadOptions",
    "ToolCallItem",
    "Turn",
    "Usage",
    "__version__",
]
