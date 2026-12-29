---
name: lark-skill-maker
version: 1.0.0
description: "Create custom Skills for lark-cli. Use when the user needs to wrap Lark API operations into a reusable Skill (wrapping atomic APIs or orchestrating multi-step flows)."
metadata:
  requires:
    bins: ["lark-cli"]
---

# Skill Maker

Creates a new Skill on top of lark-cli. Skill = one `SKILL.md` that teaches the AI how to complete tasks with CLI commands.

## Core CLI capabilities

```bash
lark-cli <service> <resource> <method>          # Registered API
lark-cli <service> +<verb>                      # Shortcut (high-level wrapper)
lark-cli api <METHOD> <path> [--data/--params]  # Any Lark OpenAPI
lark-cli schema <service.resource.method>       # Look up parameter definitions
```

Priority: Shortcut > registered API > raw `api` call.

## Researching APIs

```bash
# 1. Check the existing API resources and Shortcuts
lark-cli <service> --help

# 2. Look up parameter definitions
lark-cli schema <service.resource.method>

# 3. Call unregistered APIs directly with api
lark-cli api GET /open-apis/vc/v1/rooms --params '{"page_size":"50"}'
lark-cli api POST /open-apis/vc/v1/rooms/search --data '{"query":"5F"}'
```

If the commands above cannot cover the need (the CLI has no matching registered API or Shortcut), use [lark-openapi-explorer](../lark-openapi-explorer/SKILL.md) to dig out the native OpenAPI endpoint level by level from the official Lark documentation repository, get the full method, path, parameter and permission information, then complete the task with a raw `lark-cli api` call.

Use the process above to determine which APIs, parameters and scopes are needed.

## SKILL.md template

Place the file at `skills/lark-<name>/SKILL.md`:

```markdown
---
name: lark-<name>
version: 1.0.0
description: "<feature description>. Use when the user needs <trigger situation>."
metadata:
  requires:
    bins: ["lark-cli"]
---


# <Title>

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md).

## Commands

\```bash
# Single-step operation
lark-cli api POST /open-apis/xxx --data '{...}'

# Multi-step orchestration: explain how data passes between steps
# Step 1: ... (record the returned xxx_id)
# Step 2: use the xxx_id from Step 1
\```

## Permissions

| Operation | Required scope |
|------|-----------|
| xxx | `scope:name` |
```

## Key principles

- **description determines triggering** — include feature keywords + "Use when the user needs ..."
- **Authentication** — list the required scopes. When permissions are missing, have the agent add them per the canonical template in `cli-skills/lark-shared/SKILL.md` §Agent-initiated authentication: run `--recommend` if basic scopes are missing, run `--scope <name>` if a highly sensitive scope outside the recommended set is missing, and in both cases the agent handles it itself with `--no-wait --json` + background `--device-code`. In the document, **point to the canonical template**; do not repeat the whole `lark-cli auth login` command, and do not teach `--domain` anymore.
- **Security** — confirm the intent of the user before write operations; a `--dry-run` preview is recommended
- **Orchestration** — explain data passing, rollback on failure, and steps that can run in parallel
