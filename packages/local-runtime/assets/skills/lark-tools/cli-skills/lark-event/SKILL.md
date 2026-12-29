---
name: lark-event
version: 1.0.0
description: "Lark event subscription: receive Lark events (messages, contacts changes, calendar changes, etc.) in real time over a WebSocket long connection and output NDJSON to stdout. Supports the compact Agent-friendly format, regex routing, and file output. Use when the user needs to receive Lark events in real time or build an event-driven pipeline."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli event --help"
---

# event (v1)

> **Prerequisite:** First read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md) to understand authentication, permission handling, and safety rules.

## Shortcuts (recommended first)

A shortcut is a high-level wrapper around a common operation (`lark-cli event +<verb> [flags]`). Prefer the shortcut for any operation that has one.

| Shortcut | Description |
|----------|------|
| [`+subscribe`](references/lark-event-subscribe.md) | Subscribe to Lark events via WebSocket long connection (read-only, NDJSON output); bot-only; supports compact agent-friendly format, regex routing, file output |
