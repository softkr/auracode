
# sheets +move-dimension (move rows/columns)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +move-dimension`.

Moves the rows/columns in a given range to the destination position. After the move, the rows/columns originally at the destination shift right or down accordingly.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Move rows 0-1 to the position of row 4
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS \
  --start-index 0 --end-index 1 --destination-index 4

# Move column 2 to the position of column 0
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS \
  --start-index 2 --end-index 2 --destination-index 0

# Preview parameters only
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS \
  --start-index 0 --end-index 1 --destination-index 4 --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID |
| `--dimension <ROWS\|COLUMNS>` | Yes | Operation dimension: `ROWS` or `COLUMNS` |
| `--start-index <n>` | Yes | Source start position (0-indexed) |
| `--end-index <n>` | Yes | Source end position (0-indexed, inclusive) |
| `--destination-index <n>` | Yes | Destination position (0-indexed) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON (on success, `data` is an empty object `{}`).

## See also

- [lark-sheets-info](lark-sheets-info.md) — view the current row and column counts
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
