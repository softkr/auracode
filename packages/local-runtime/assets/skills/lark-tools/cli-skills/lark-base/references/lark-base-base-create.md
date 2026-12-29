# base +base-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new Base. A parent folder and time zone can be specified.

## Recommended command

```bash
lark-cli base +base-create \
  --name "New Base"

lark-cli base +base-create \
  --name "Project management" \
  --folder-token fld_xxx \
  --time-zone Asia/Shanghai
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--name <name>` | Yes | New Base name |
| `--folder-token <token>` | No | Target folder token |
| `--time-zone <tz>` | No | Time zone, e.g. `Asia/Shanghai` |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases
```

## Return highlights

- Returns `base`.
- The CLI additionally marks `created: true`.
- When replying with the result, you must proactively give an accessible link to the new Base:
  - Prefer `base.url` from the returned result
  - Also return the token of the new Base. The field name follows the actual return value, commonly `base_token` or `app_token`
  - If this return has no `url`, return at least the name and token of the new Base

> [!IMPORTANT]
> If the Base was **created with the app identity (bot)**, after successful creation the shortcut automatically attempts to add `full_access` (administrator) permission on that Base for the current CLI user, and attaches a `permission_grant` field to the output.
>
> `permission_grant.status` means the following:
> - `granted`: the current CLI user received administrator permission on the Base
> - `skipped`: the Base was created successfully, but there is no current CLI user to authorize, or the creation result has no token that can be authorized
> - `failed`: the Base was created successfully but automatic authorization failed. The result includes the failure reason, and the user can retry authorization later or continue handling the Base with the app identity (bot)
>
> When replying with the creation result, in addition to `base token` and an accessible link, you must also clearly tell the user the `permission_grant` result.
>
> **Even so, do not perform an owner transfer on your own.** If the user needs the owner moved to themselves, you must confirm separately.

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. First confirm the Base name.
2. `--folder-token` and `--time-zone` are both optional. If the user did not ask for them, do not ask additional questions.
3. On successful creation, collect and return the Base name, token, and any accessible link in the response.

## See also

- [lark-base-workspace.md](lark-base-workspace.md) — base / workspace index page
- [lark-base-base-copy.md](lark-base-base-copy.md) — copy a Base
