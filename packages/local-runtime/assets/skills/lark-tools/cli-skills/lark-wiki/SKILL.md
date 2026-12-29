---
name: lark-wiki
version: 1.0.0
description: "Lark Wiki: manage knowledge spaces, space members, and document nodes. Supports creating and querying knowledge spaces, viewing and managing space members, managing node hierarchy, and organizing documents and shortcuts in the Wiki. Use when the user looks for or creates a document in the Wiki, browses the structure of a knowledge space, views or manages space members, or moves or copies nodes."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli wiki --help"
---

# wiki (v2)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

> **Hard limits on member management:**
> - If the target is a "department", first determine the identity, then decide whether to continue.
> - `--as bot` corresponds to `tenant_access_token`. Official limitation: under this identity, knowledge space members cannot be added by department ID (`opendepartmentid`).
> - For "department + --as bot", calling `lark-cli wiki members create` first as trial and error is forbidden. Explain directly that this path is not possible.
> - If the user explicitly asked to "run with the bot identity" and the target is a department, you must say that the bot path cannot complete it and stop. Do not silently switch to `--as user`.

## Quick decisions

- If the user gave a Wiki URL (`.../wiki/<token>`) and member lookup/add/delete is needed afterwards: first get `space_id` with `lark-cli wiki spaces get_node --params '{"token":"<wiki_token>"}'`, then consistently use `space_id` for the later member APIs.
- If the user wants to create a new node in the Wiki, prefer `lark-cli wiki +node-create`.
- If the user says "add a member/admin to the Wiki": first resolve the target as one of "user / group / department", then decide `member_type`. Do not call `wiki members create` first and infer the type backwards from the error.
- If the user says "department + bot": this is a known unsupported path. Do not keep trying `wiki members create --as bot`; tell them directly that it must be changed to `--as user`, or state clearly that the current request cannot be completed.
- If the user says "user / group + add member": first resolve the corresponding ID, then run `wiki members create`.

## Member addition procedure

- Before calling `lark-cli wiki members create`, first resolve the "person / group / department" in natural language into the correct `member_id`. Do not guess the format.
- For user targets, prefer `member_type=openid` by default: get `open_id` with `lark-cli contact +search-user --query "<name/email/phone number>" --format json`.
- Group targets use `member_type=openchat`: get `chat_id` with `lark-cli im +chat-search --query "<group name keyword>" --format json`.
- Use `userid` / `unionid` only when a downstream step explicitly requires it. First obtain `open_id`, then call `lark-cli api GET /open-apis/contact/v3/users/<open_id> --params '{"user_id_type":"open_id"}' --format json` to read `user_id` / `union_id`.
- Department targets use `member_type=opendepartmentid`: the current CLI has no shortcut, so call `lark-cli api POST /open-apis/contact/v3/departments/search --as user --params '{"department_id_type":"open_department_id"}' --data '{"query":"<department name>"}'` to get `open_department_id`.
- Call `lark-cli wiki members create` only after confirming that both the target type and the identity are viable. For a department target it must be `--as user`.

## Shortcuts (recommended first)

Shortcuts are high-level wrappers around common operations (`lark-cli wiki +<verb> [flags]`). Prefer them for operations that have a Shortcut.

| Shortcut | Description |
|----------|------|
| [`+move`](references/lark-wiki-move.md) | Move a wiki node, or move a Drive document into Wiki |
| [`+node-create`](references/lark-wiki-node-create.md) | Create a wiki node with automatic space resolution |

## Target semantics constraints

- `My Document Library` / `my document library` / `my wiki` / `personal wiki` / `my_library` must all be treated as the **Wiki personal library**, not the Drive root directory
- When handling such targets, first resolve the actual `space_id` for `my_library`, then run `wiki +move`, `wiki +node-create`, or another Wiki write operation
- Do not fall back to `drive +move` just because there is no explicit `space_id`
- Enter Drive-domain handling only when the user explicitly says a Drive folder, the cloud space root directory, or `My Space`

## API Resources

```bash
lark-cli schema wiki.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli wiki <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### spaces

- `get` — Get knowledge space information
- `get_node` — Get knowledge space node information
- `list` — List knowledge spaces

### members

- `create` — Add a knowledge space member
- `delete` — Delete a knowledge space member
- `list` — List knowledge space members

### nodes

- `copy` — Create a copy of a knowledge space node
- `create` — Create a knowledge space node
- `list` — List child nodes of a knowledge space

## Permission table

| Method | Required scope |
|------|-----------|
| `spaces.get` | `wiki:space:read` |
| `spaces.get_node` | `wiki:node:read` |
| `spaces.list` | `wiki:space:retrieve` |
| `members.create` | `wiki:member:create` |
| `members.delete` | `wiki:member:update` |
| `members.list` | `wiki:member:retrieve` |
| `nodes.copy` | `wiki:node:copy` |
| `nodes.create` | `wiki:node:create` |
| `nodes.list` | `wiki:node:retrieve` |
