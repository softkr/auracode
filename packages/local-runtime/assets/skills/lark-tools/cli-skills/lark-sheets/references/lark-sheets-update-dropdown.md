
# sheets +update-dropdown (update a dropdown list)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +update-dropdown`.

Updates the options, colors and other settings of an existing dropdown list. Multiple ranges can be updated at once.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
lark-cli sheets +update-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" \
  --ranges '["<sheetId>!A1:A100", "<sheetId>!C1:C100"]' \
  --condition-values '["New Option 1", "New Option 2", "New Option 3"]'

# Update to multi-select + coloring
lark-cli sheets +update-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" \
  --ranges '["<sheetId>!A1:A100"]' \
  --condition-values '["Option A", "Option B"]' \
  --multiple --highlight --colors '["#1FB6C1", "#F006C2"]'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--ranges` | Yes | JSON array of ranges (e.g. `'["sheetId!A1:A100"]'`) |
| `--condition-values` | Yes | New dropdown options, JSON array |
| `--multiple` | No | Whether multi-select, default false |
| `--highlight` | No | Whether colored, default false |
| `--colors` | No | JSON array of RGB colors, must correspond one-to-one with `--condition-values` |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing `spreadsheetToken`, `sheetId`, `dataValidation` (option values and color mapping).

## See also

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — set up a dropdown list
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — query a dropdown list
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — delete a dropdown list
