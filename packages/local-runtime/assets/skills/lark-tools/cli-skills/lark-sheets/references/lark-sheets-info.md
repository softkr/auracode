
# sheets +info (view spreadsheet/worksheet information)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +info`.

Used to:

- Obtain `spreadsheet_token` from a spreadsheet URL / token
- List worksheets (`sheet_id`, title, row/column counts, etc.) for later use by `+read/+write/+find/+export`

## Commands

```bash
# Pass a URL (spaces/quotes/backticks mixed in when the user pastes are tolerated; wiki URLs are supported)
lark-cli sheets +info --url "https://example.larksuite.com/sheets/shtxxxxxxxx"

# Pass a spreadsheet_token
lark-cli sheets +info --spreadsheet-token "shtxxxxxxxx"

# Preview request parameters only (no request is sent)
lark-cli sheets +info --url "https://..." --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `spreadsheet_token`: reused by later commands
- `sheets[]`: per worksheet `sheet_id`, `title`, `row_count`, `column_count`, etc.

## See also

- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters