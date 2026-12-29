
# sheets +delete-dropdown (delete a dropdown list)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +delete-dropdown`.

Deletes the dropdown list configuration of a given range. Multiple ranges can be deleted at once.

> [!CAUTION]
> This is a **delete operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Delete a single range
lark-cli sheets +delete-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --ranges '["<sheetId>!A2:A100"]'

# Delete multiple ranges
lark-cli sheets +delete-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --ranges '["<sheetId>!A2:A100", "<sheetId>!C1:C50"]'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--ranges` | Yes | JSON array of ranges (e.g. `'["sheetId!A2:A100"]'`), up to 5000 cells per range, up to 100 ranges per call |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `rangeResults[].range` — the corresponding range
- `rangeResults[].success` — whether it succeeded
- `rangeResults[].updatedCells` — number of affected cells

## See also

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — set up a dropdown list
- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — update a dropdown list
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — query a dropdown list
