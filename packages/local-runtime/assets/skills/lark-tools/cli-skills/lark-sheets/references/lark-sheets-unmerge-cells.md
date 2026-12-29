
# sheets +unmerge-cells (unmerge cells)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +unmerge-cells`.

Unmerges the merged cells within a given range.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Unmerge the merged cells in range A1:B2
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2"

# Used with --sheet-id
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:B2"

# Preview only
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | Yes | Cell range (`<sheetId>!A1:B2`, or `A1:B2` with `--sheet-id`) |
| `--sheet-id <id>` | No | Worksheet ID (for relative ranges) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing `spreadsheetToken`.

## See also

- [lark-sheets-merge-cells](lark-sheets-merge-cells.md) — merge cells
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
