
# sheets +add-dimension (add rows/columns)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +add-dimension`.

Appends empty rows or empty columns at the end of a worksheet without affecting existing data.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Append 10 rows at the end
lark-cli sheets +add-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --length 10

# Append 3 columns at the end
lark-cli sheets +add-dimension --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --length 3

# Preview parameters only (no request is sent)
lark-cli sheets +add-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --length 5 --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID |
| `--dimension <ROWS\|COLUMNS>` | Yes | Operation dimension: `ROWS` or `COLUMNS` |
| `--length <n>` | Yes | Number to append (1-5000) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `addCount`: number of rows/columns actually appended
- `majorDimension`: `ROWS` or `COLUMNS`

## See also

- [lark-sheets-info](lark-sheets-info.md) — view the current row and column counts
- [lark-sheets-delete-dimension](lark-sheets-delete-dimension.md) — delete rows/columns
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
