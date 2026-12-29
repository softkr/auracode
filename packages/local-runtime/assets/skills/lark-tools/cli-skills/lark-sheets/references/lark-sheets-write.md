
# sheets +write (write cells / overwrite)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +write`.

- `--values` must be a 2D array JSON
- Built-in size validation: up to 5000 rows, up to 100 columns per row
- If `--sheet-id` is passed, `--range` can be `A1:D10` or `C2`
- If `--range` gives only `<sheetId>` or a single starting cell, the tool automatically expands it to a rectangular range matching the size of `--values`

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Overwrite a rectangular area
lark-cli sheets +write --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" \
  --values '[["name","age"],["alice",18]]'

# With --sheet-id, a relative range can be written directly
lark-cli sheets +write --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C2" \
  --values '[["hello"]]'

# Only sheetId given: starts at A1 and expands automatically to the size of values
lark-cli sheets +write --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>" \
  --values '[["hello","world"]]'

# Preview parameters only (no request is sent)
lark-cli sheets +write --spreadsheet-token "shtxxxxxxxx" --range "<sheetId>!A1:B2" \
  --values '[["name","age"],["alice",18]]' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | No | Write range: `<sheetId>!A1:D10`, `A1:D10` / `C2` (requires `--sheet-id`), or `<sheetId>` |
| `--sheet-id <id>` | No | Worksheet ID (takes effect when `--range` is not provided) |
| `--values <json>` | Yes | 2D array JSON (values to write) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `updated_range/updated_rows/updated_columns/updated_cells`
- `revision`

## See also

- [lark-sheets-read](lark-sheets-read.md) — the range can be verified with read before writing
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
