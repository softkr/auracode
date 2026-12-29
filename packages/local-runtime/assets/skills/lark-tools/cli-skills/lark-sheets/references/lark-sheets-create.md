
# sheets +create (create a spreadsheet)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +create`.

Features:

- Creates a spreadsheet and returns its URL in one step
- Optionally, `--headers/--data` are written automatically after creation, starting at A1 of the first worksheet

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

> [!IMPORTANT]
> If the spreadsheet is **created with the app identity (bot)**, such as `lark-cli sheets +create --as bot`, then after the spreadsheet is created successfully the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on the spreadsheet**.
>
> When creating with app identity, the result additionally returns a `permission_grant` field that states the authorization result explicitly.
> - `status = granted`: the current CLI user has obtained manage permission on the spreadsheet
> - `status = skipped`: no usable current-user `open_id` exists locally, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent continue granting permission to the current user with app identity (bot)
> - `status = failed`: the spreadsheet was created, but automatically authorizing the user failed; the failure reason is included, with a suggestion to retry later or continue handling the spreadsheet with the bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Commands

```bash
# Simplest: create only
lark-cli sheets +create --title "Warehouse Management Revenue Report"

# Create and write headers + initial data
lark-cli sheets +create --title "Warehouse Management Revenue Report" \
  --headers '["Warehouse","Month","Inbound Amount","Outbound Amount","Sales Revenue","Gross Margin"]' \
  --data '[["East Warehouse 1","2026-03",125000,98000,168000,"41.7%"]]'

# Create in a specified folder (folder_token)
lark-cli sheets +create --title "Test Sheet" --folder-token "fldbc_xxx"

# Preview parameters only (no request is sent)
lark-cli sheets +create --title "Test Sheet" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--title <title>` | Yes | Spreadsheet title |
| `--folder-token <token>` | No | Drive folder token (creates in the specified directory) |
| `--headers <json>` | No | 1D array JSON (headers; written to A1) |
| `--data <json>` | No | 2D array JSON (initial data; written right after the headers) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `spreadsheet_token`
- `title`
- `url`
- `permission_grant` (returned only with `--as bot`)

## See also

- [lark-sheets-write](lark-sheets-write.md) — overwrite later
- [lark-sheets-append](lark-sheets-append.md) — append later
- [lark-shared](../../lark-shared/SKILL.md)
