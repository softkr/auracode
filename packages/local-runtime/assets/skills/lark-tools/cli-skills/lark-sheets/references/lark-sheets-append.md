
# sheets +append (append rows)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +append`.

- `--values` must be a 2D array JSON
- Built-in size validation: up to 5000 rows, up to 100 columns per row
- `--range` can be `<sheetId>` or `<sheetId>!A1:D10`
- If `--sheet-id` is passed, `--range` can also be just `A1:D10` or `C2`

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Append one row (6-column example)
lark-cli sheets +append --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1" \
  --values '[["East Warehouse 1","2026-03",125000,98000,168000,"41.7%"]]'

# Combined with --sheet-id, a relative range can be written directly
lark-cli sheets +append --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1" \
  --values '[["A","B"]]'

# Preview parameters only (no request is sent)
lark-cli sheets +append --spreadsheet-token "shtxxxxxxxx" --range "<sheetId>!A1" \
  --values '[["A","B"]]' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | No | Append range: `<sheetId>!A1:D10`, `A1:D10` / `C2` (requires `--sheet-id`), or `<sheetId>` |
| `--sheet-id <id>` | No | Worksheet ID (takes effect when `--range` is not provided) |
| `--values <json>` | Yes | 2D array JSON (row data to append) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `table_range`
- `updated_range/updated_rows/updated_columns/updated_cells`
- `revision`

## See also

- [lark-sheets-read](lark-sheets-read.md) — can verify with read after appending
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
