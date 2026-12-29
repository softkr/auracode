
# sheets +update-dimension (update row/column properties)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +update-dimension`.

Updates the properties of rows/columns in a given range; supports setting visibility and row height/column width.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Hide rows 1-3
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 3 \
  --visible=false

# Set the width of columns 1-5 to 120px
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 1 --end-index 5 \
  --fixed-size 120

# Set visibility + row height at the same time
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 10 \
  --visible=true --fixed-size 50

# Preview parameters only
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 3 \
  --visible=true --dry-run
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
| `--visible <true\|false>` | No | `true` shows / `false` hides (at least one of this and `--fixed-size` must be passed) |
| `--fixed-size <px>` | No | Row height or column width (pixels) (at least one of this and `--visible` must be passed) |
| `--dry-run` | No | Only print parameters; do not execute the request |

> **Note**: `--visible` is a bool flag, so when passing a value use the `--visible=true` or `--visible=false` form.

## Output

JSON (on success, `data` is an empty object `{}`).

## See also

- [lark-sheets-info](lark-sheets-info.md) — view current row/column properties
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
