# base +base-copy

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Copies an existing Base. You can also copy only the structure without the content.

## Recommended command

```bash
lark-cli base +base-copy \
  --base-token app_xxx \
  --name "Copied Base"

lark-cli base +base-copy \
  --base-token app_xxx \
  --name "Copied Base" \
  --folder-token fld_xxx \
  --time-zone Asia/Shanghai \
  --without-content
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Source Base Token |
| `--name <name>` | No | New Base name |
| `--folder-token <token>` | No | Target folder token |
| `--time-zone <tz>` | No | Time zone, e.g. `Asia/Shanghai` |
| `--without-content` | No | Copy only the structure, not the content |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/copy
```

## Return highlights

- Returns `base`.
- The CLI additionally marks `copied: true`.
- When replying with the result, you must proactively give an accessible link to the new Base:
  - Prefer `base.url` from the returned result
  - Also return the token of the new Base. The field name follows the actual return value, commonly `base_token` or `app_token`
  - If this return has no `url`, return at least the name and token of the new Base

> [!IMPORTANT]
> If the Base was **copied with the app identity (bot)**, after a successful copy the shortcut automatically attempts to add `full_access` (administrator) permission on that Base for the current CLI user, and attaches a `permission_grant` field to the output.
>
> `permission_grant.status` means the following:
> - `granted`: the current CLI user received administrator permission on the Base
> - `skipped`: the Base copy succeeded, but there is no current CLI user to authorize, or the copy result has no token that can be authorized
> - `failed`: the Base copy succeeded but automatic authorization failed. The result includes the failure reason, and the user can retry authorization later or continue handling the Base with the app identity (bot)
>
> When replying with the copy result, in addition to `base token` and an accessible link, you must also clearly tell the user the `permission_grant` result.
>
> **Even so, do not perform an owner transfer on your own.** If the user needs the owner moved to themselves, you must confirm separately.

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. First confirm the source Base Token.
2. `--name`, `--folder-token` and `--time-zone` are all optional. If the user did not ask for them, do not ask additional questions about these optional parameters.
3. If only the structure is needed, pass `--without-content` explicitly.
4. On a successful copy, collect and return the new Base name, token, and any accessible link in the response.

## See also

- [lark-base-workspace.md](lark-base-workspace.md) — base / workspace index page
- [lark-base-base-create.md](lark-base-base-create.md) — create a brand new Base
