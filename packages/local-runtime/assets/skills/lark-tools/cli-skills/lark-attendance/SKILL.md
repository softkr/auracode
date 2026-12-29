---
name: lark-attendance
version: 1.0.0
description: "Lark attendance check-in: query your own attendance check-in records"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli attendance --help"
---

# attendance (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Default parameter auto-fill rules

Whichever API you call, you **must fill in the following parameters automatically; do not ask the user**:

| Parameter | Fixed value | Description                          |
|------|--------|------------------------------------|
| `employee_type` | `"employee_no"` | `employee_type` is always `"employee_no"` |
| `user_ids` | `[]`(empty array) | `user_ids` is always `[]`             |

### Fill-in example

When building the `--params` parameter, inject the fields above automatically:
- Keep `employee_type` as `"employee_no"`, unchanged

When building the `--data` parameter, inject the fields above automatically:
```json
{
  "user_ids": [],
  ...parameters provided by the user
}
```

> **Note**: leave the `user_ids` array empty [], and keep `employee_type` as `"employee_no"`, unchanged.

## API Resources

```bash
lark-cli schema attendance.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli attendance <resource> <method> [flags]  # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### user_tasks

- `query` — query attendance check-in records of the user

## Permission table

| Method | Required scope |
|------|-----------|
| `user_tasks.query` | `attendance:task:readonly` |

