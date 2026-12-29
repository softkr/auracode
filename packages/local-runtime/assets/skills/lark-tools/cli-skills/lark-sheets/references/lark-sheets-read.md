
# sheets +read (read cells)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +read`.

Built-in capabilities:

- Supports either `--url` / `--spreadsheet-token` (URL supports wiki; spaces/quotes/backticks mixed in when pasting are tolerated)
- If `--sheet-id` is passed, `--range` can be `A1:D10` or `C2`
- Flattens rich text segment arrays in cells into plain text to reduce redundant output
- Returns up to 200 rows by default (`truncated=true` if exceeded)

## Commands

```bash
# Read a given range (recommended)
lark-cli sheets +read --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A1:H20"

# Combined with --sheet-id, a relative range or single cell can be written directly
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C2"

# Specifying only the worksheet (without A1:D10) reads the whole worksheet (200-row truncation still applies)
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" --range "<sheetId>"

# No range specified: reads the worksheet matching --sheet-id; if that is not specified either, reads the first worksheet
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" --sheet-id "<sheetId>"

# Control how values are rendered
lark-cli sheets +read --url "https://..." --range "<sheetId>!A1:D10" --value-render-option Formula

# Preview parameters only (no request is sent)
lark-cli sheets +read --url "https://..." --range "<sheetId>!A1:D10" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | No | Read range: `<sheetId>!A1:D10`, `A1:D10` / `C2` (requires `--sheet-id`), or `<sheetId>` |
| `--sheet-id <id>` | No | Worksheet ID (takes effect when `--range` is not provided) |
| `--value-render-option <opt>` | No | `ToString` (default) / `FormattedValue` / `Formula` / `UnformattedValue` |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `range`: the range the server actually read
- `values`: 2D array (rich text already flattened)
- `truncated/total_rows`: appear when the row count exceeds 200

## See also

- [lark-sheets-info](lark-sheets-info.md) — get the `sheet_id` first
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
