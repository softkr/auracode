
# sheets +insert-dimension (insert rows/columns)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +insert-dimension`.

Inserts empty rows or empty columns at a given position; existing data moves down or right. Supports inheriting the style of adjacent rows/columns.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Insert 4 empty rows before row 3 (0-indexed, insert positions 3~7, 7 excluded)
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7

# Insert columns and inherit the style of the preceding column
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 2 --end-index 4 \
  --inherit-style BEFORE

# Preview parameters only
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 0 --end-index 2 --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID |
| `--dimension <ROWS\|COLUMNS>` | Yes | Operation dimension: `ROWS` or `COLUMNS` |
| `--start-index <n>` | Yes | Start position (0-indexed) |
| `--end-index <n>` | Yes | End position (0-indexed, exclusive; number inserted = end - start) |
| `--inherit-style <BEFORE\|AFTER>` | No | Style inheritance direction: `BEFORE` inherits from before, `AFTER` from after; if not passed, the style is blank |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON (on success, `data` is an empty object `{}`).

## See also

- [lark-sheets-add-dimension](lark-sheets-add-dimension.md) — append rows/columns at the end
- [lark-sheets-delete-dimension](lark-sheets-delete-dimension.md) — delete rows/columns
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
