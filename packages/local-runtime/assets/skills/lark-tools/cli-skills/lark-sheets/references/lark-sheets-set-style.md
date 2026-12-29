
# sheets +set-style (set cell style)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +set-style`.

Sets styles (font, color, alignment, border, etc.) on the cells in a given range.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Set bold + red background
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:C3" \
  --style '{"font":{"bold":true},"backColor":"#ff0000"}'

# With --sheet-id + center alignment
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:D1" \
  --style '{"hAlign":1,"vAlign":1,"font":{"bold":true,"font_size":"12pt/1.5"}}'

# Clear formatting
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:Z100" --style '{"clean":true}'

# Preview only
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --style '{"foreColor":"#0000ff"}' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--range <range>` | Yes | Cell range (`<sheetId>!A1:B2`, or with `--sheet-id`) |
| `--sheet-id <id>` | No | Worksheet ID (for relative ranges) |
| `--style <json>` | Yes | Style JSON object |
| `--dry-run` | No | Only print parameters; do not execute the request |

### style JSON fields

| Field | Type | Description |
|------|------|------|
| `font.bold` | bool | Bold |
| `font.italic` | bool | Italic |
| `font.font_size` | string | Font size, e.g. `"12pt/1.5"` |
| `font.clean` | bool | Clear font formatting |
| `textDecoration` | int | 0=none, 1=underline, 2=strikethrough, 3=both |
| `formatter` | string | Number format |
| `hAlign` | int | Horizontal alignment: 0=left, 1=center, 2=right |
| `vAlign` | int | Vertical alignment: 0=top, 1=middle, 2=bottom |
| `foreColor` | string | Font color (hex, e.g. `"#000000"`) |
| `backColor` | string | Background color (hex) |
| `borderType` | string | Border: FULL_BORDER, OUTER_BORDER, INNER_BORDER, NO_BORDER, etc. |
| `borderColor` | string | Border color (hex) |
| `clean` | bool | Clear all formatting |

## Output

JSON, containing `updates` (updatedRange, updatedRows, updatedColumns, updatedCells, revision).

## See also

- [lark-sheets-batch-set-style](lark-sheets-batch-set-style.md) — set styles in batch
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
