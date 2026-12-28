"""Windows launcher resolution. Runs on every platform with synthetic launchers."""

from __future__ import annotations

from pathlib import Path

import pytest

from auracode import AuraNotFoundError
from auracode._cli import resolve_cli

NPM_SHIM = """@ECHO off
GOTO start
:find_dp0
SET dp0=%~dp0
EXIT /b
:start
SETLOCAL
CALL :find_dp0

IF EXIST "%dp0%\\bun.exe" (
  SET "_prog=%dp0%\\bun.exe"
) ELSE (
  SET "_prog=bun"
  SET PATHEXT=%PATHEXT:;.JS;=;%
)

endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & \
"%_prog%"  "%dp0%\\node_modules\\@softkr\\auracode\\dist\\cli.js" %*
"""


def touch(path: Path, text: str = "") -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def npm_install(root: Path) -> tuple[Path, Path]:
    shim = touch(root / "aura.cmd", NPM_SHIM)
    entry = touch(root / "node_modules" / "@softkr" / "auracode" / "dist" / "cli.js")
    return shim, entry


def test_npm_cmd_shim_runs_its_js_entry_with_bun(tmp_path: Path) -> None:
    shim, entry = npm_install(tmp_path)
    cli = resolve_cli(str(shim), {}, platform="win32")
    assert cli.path == str(entry)
    command = cli.command(["--version"])
    assert Path(command[0]).stem == "bun" and command[1] == "--no-env-file"
    assert command[-2:] == [str(entry), "--version"]


def test_unknown_batch_file_is_rejected_instead_of_run_through_cmd(tmp_path: Path) -> None:
    launcher = touch(tmp_path / "aura.bat", "@echo off\r\nsomething-else %*\r\n")
    with pytest.raises(AuraNotFoundError, match="JS entry"):
        resolve_cli(str(launcher), {}, platform="win32")


def test_windows_shell_shim_and_native_executable(tmp_path: Path) -> None:
    entry = touch(tmp_path / "node_modules" / "@softkr" / "auracode" / "dist" / "cli.js")
    shim = touch(
        tmp_path / "aura",
        '#!/bin/sh\nexec bun  "$basedir/node_modules/@softkr/auracode/dist/cli.js" "$@"\n',
    )
    assert resolve_cli(str(shim), {}, platform="win32").path == str(entry)
    native = touch(tmp_path / "aura.exe")
    assert resolve_cli(str(native), {}, platform="win32").command(["x"]) == [str(native), "x"]


def test_windows_environment_names_are_case_insensitive(tmp_path: Path) -> None:
    shim, entry = npm_install(tmp_path)
    assert resolve_cli(None, {"Aura_Bin": str(shim)}, platform="win32").path == str(entry)


def test_posix_launchers_run_directly(tmp_path: Path) -> None:
    launcher = touch(tmp_path / "aura.cmd", NPM_SHIM)
    assert resolve_cli(str(launcher), {}, platform="linux").command(["x"]) == [str(launcher), "x"]
