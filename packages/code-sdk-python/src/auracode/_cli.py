"""Locates and version-checks the ``aura`` CLI. Mirrors ``packages/code-sdk/src/cli-resolver.ts``
and the Windows launcher handling of ``project-bin.ts``: the SDK never starts the CLI through a
shell, so Windows ``.cmd`` launchers are followed to the JS entry they run.
"""

from __future__ import annotations

import asyncio
import os
import re
import shutil
import sys
from collections.abc import Mapping
from dataclasses import dataclass

from .errors import AURA_INSTALL_HINT, AuraNotFoundError, AuraVersionError

MIN_CLI_VERSION = (0, 6, 3)
_JS_SUFFIXES = (".js", ".mjs", ".cjs")
#: Windows files that CreateProcess runs directly, without cmd.exe.
_WINDOWS_NATIVE = (".exe", ".com")
#: JS entry in an npm / pnpm ``.cmd`` shim.
_CMD_SHIM_ENTRY = re.compile(r'"%~?dp0%?\\?([^"%]+\.(?:c|m)?js)"', re.IGNORECASE)
#: JS entry in an npm / pnpm POSIX shell or PowerShell shim.
_SHELL_SHIM_ENTRY = re.compile(r'"\$basedir[\\/]([^"$]+\.(?:c|m)?js)"')
_SHIM_HEAD_BYTES = 4096
#: Bun otherwise loads ``.env`` and runs the ``bunfig.toml`` preload of the working directory,
#: which can be an untrusted checkout. Matches the shebang of the CLI entry.
_BUN_ISOLATION_ARGS = (
    ("--no-env-file",) if sys.platform == "win32" else ("--no-env-file", "--config=/dev/null")
)


@dataclass(frozen=True)
class ResolvedCli:
    """How to start the CLI."""

    path: str
    """The executable, or the JS entry that runs with Bun."""

    def command(self, args: list[str]) -> list[str]:
        if self.path.lower().endswith(_JS_SUFFIXES):
            return [shutil.which("bun") or "bun", *_BUN_ISOLATION_ARGS, self.path, *args]
        return [self.path, *args]


def resolve_cli(
    bin: str | None, env: Mapping[str, str], platform: str = sys.platform
) -> ResolvedCli:
    """Explicit ``bin`` → ``$AURA_BIN`` → ``aura`` on ``PATH``."""
    explicit = bin or _env(env, "AURA_BIN", platform) or None
    if explicit:
        path = os.path.abspath(os.path.expanduser(explicit))
        if not os.path.isfile(path):
            source = "bin" if bin else "AURA_BIN"
            raise AuraNotFoundError(f"aura CLI from {source} does not exist: {path}")
        return _from_executable(path, platform)
    found = shutil.which("aura", path=_env(env, "PATH", platform) or os.defpath)
    if not found:
        raise AuraNotFoundError(
            "Could not find the aura CLI on PATH. Install it with "
            f"`{AURA_INSTALL_HINT}`, set AURA_BIN, or pass AuraOptions(bin=...)."
        )
    return _from_executable(found, platform)


def _from_executable(path: str, platform: str) -> ResolvedCli:
    extension = os.path.splitext(path)[1].lower()
    if extension in _JS_SUFFIXES or platform != "win32" or extension in _WINDOWS_NATIVE:
        return ResolvedCli(path)
    # A batch file or shell shim would need cmd.exe and its quoting rules, and cancelling it would
    # stop only cmd.exe and leave the CLI running. Run the JS entry behind it instead.
    try:
        head = _read_head(path)
    except OSError:
        head = ""
    pattern = _CMD_SHIM_ENTRY if extension in (".cmd", ".bat") else _SHELL_SHIM_ENTRY
    entry = _parse_shim(pattern, head, path)
    if entry is None:
        raise AuraNotFoundError(
            f"Found {path}, but could not determine the JS entry it runs. "
            "Pass the CLI's JS entry as AuraOptions(bin=...) or AURA_BIN."
        )
    return ResolvedCli(entry)


def _parse_shim(pattern: re.Pattern[str], content: str, shim: str) -> str | None:
    match = pattern.search(content)
    if not match:
        return None
    parts = [part for part in re.split(r"[\\/]", match.group(1)) if part]
    entry = os.path.normpath(os.path.join(os.path.dirname(shim), *parts))
    return entry if os.path.isfile(entry) else None


def _read_head(path: str) -> str:
    with open(path, "rb") as handle:
        return handle.read(_SHIM_HEAD_BYTES).decode("utf-8", "replace")


def _env(env: Mapping[str, str], key: str, platform: str) -> str | None:
    """Environment names are case-insensitive on Windows (``Path``)."""
    if platform != "win32":
        return env.get(key)
    return next((value for name, value in env.items() if name.upper() == key), None)


def parse_version(text: str) -> tuple[int, int, int] | None:
    match = re.search(r"(\d+)\.(\d+)\.(\d+)", text)
    if not match:
        return None
    major, minor, patch = (int(part) for part in match.groups())
    return (major, minor, patch)


async def check_cli_version(cli: ResolvedCli, env: Mapping[str, str]) -> str:
    try:
        proc = await asyncio.create_subprocess_exec(
            *cli.command(["--version"]),
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            env=dict(env),
        )
        out, err = await asyncio.wait_for(proc.communicate(), timeout=30)
    except (OSError, asyncio.TimeoutError) as error:
        raise AuraNotFoundError(f"Could not run `{cli.path} --version`: {error}") from error
    if proc.returncode != 0:
        raise AuraVersionError(
            f"`aura --version` failed ({proc.returncode}); cannot verify CLI compatibility.",
            exit_code=proc.returncode,
            stderr=err.decode("utf-8", "replace"),
        )
    text = out.decode("utf-8", "replace")
    version = parse_version(text)
    if version is None:
        raise AuraVersionError(f"Could not read the aura version from: {text.strip()!r}.")
    if version < MIN_CLI_VERSION:
        minimum = ".".join(map(str, MIN_CLI_VERSION))
        found = ".".join(map(str, version))
        raise AuraVersionError(
            f"aura {found} is older than the minimum {minimum} required by auracode-sdk. "
            "Run `aura update` for the upgrade steps."
        )
    return ".".join(map(str, version))


__all__ = ["ResolvedCli", "check_cli_version", "resolve_cli"]
