---
name: lark-approval
version: 1.0.0
description: "Lark approval API: manage approval instances and approval tasks."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli approval --help"
---

# approval (v4)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## API Resources

```bash
lark-cli schema approval.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli approval <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### instances

  - `get` — get the details of a single approval instance
  - `cancel` — recall an approval instance
  - `cc` — CC an approval instance

### tasks

  - `approve` — approve an approval task
  - `reject` — reject an approval task
  - `transfer` — transfer an approval task
  - `query` — query the task list of the user

## Permission table

| Method | Required scope |
|------|-----------|
| `instances.get` | `approval:instance:read` |
| `instances.cancel` | `approval:instance:write` |
| `instances.cc` | `approval:instance:write` |
| `tasks.approve` | `approval:task:write` |
| `tasks.reject` | `approval:task:write` |
| `tasks.transfer` | `approval:task:write` |
| `tasks.query` | `approval:task:read` |

