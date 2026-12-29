
# sheets +merge-cells (merge cells)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +merge-cells`.

Merges the cells in a given range. Supports three modes: merge all, merge by row and merge by column.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Merge all of A1:B2
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --merge-type MERGE_ALL

# Merge by row, used with --sheet-id
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:D4" --merge-type MERGE_ROWS

# Preview only
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --merge-type MERGE_ALL --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | Yes | Cell range (`<sheetId>!A1:B2`, or `A1:B2` with `--sheet-id`) |
| `--sheet-id <id>` | No | Worksheet ID (for relative ranges) |
| `--merge-type <type>` | Yes | Merge mode: `MERGE_ALL` (merge all), `MERGE_ROWS` (by row), `MERGE_COLUMNS` (by column) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing `spreadsheetToken`.

## See also

- [lark-sheets-unmerge-cells](lark-sheets-unmerge-cells.md) — unmerge cells
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
