
# sheets +delete-dimension (delete rows/columns)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +delete-dimension`.

Deletes rows or columns in a given range; existing data moves up or left.

> [!CAUTION]
> This is a **destructive write operation**. Deleted data cannot be recovered. You must confirm the intent of the user before executing, and previewing first with `--dry-run` is recommended.

## Commands

```bash
# Delete rows 3-7 (1-indexed, both ends inclusive)
lark-cli sheets +delete-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7

# Delete columns 5-8
lark-cli sheets +delete-dimension --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 5 --end-index 8

# Preview parameters only
lark-cli sheets +delete-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7 --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID |
| `--dimension <ROWS\|COLUMNS>` | Yes | Operation dimension: `ROWS` or `COLUMNS` |
| `--start-index <n>` | Yes | Start position (**1-indexed**, inclusive) |
| `--end-index <n>` | Yes | End position (**1-indexed**, inclusive) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `delCount`: number of rows/columns actually deleted
- `majorDimension`: `ROWS` or `COLUMNS`

## See also

- [lark-sheets-add-dimension](lark-sheets-add-dimension.md) — add rows/columns
- [lark-sheets-insert-dimension](lark-sheets-insert-dimension.md) — insert rows/columns
- [lark-sheets-info](lark-sheets-info.md) — view the current row and column counts
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
