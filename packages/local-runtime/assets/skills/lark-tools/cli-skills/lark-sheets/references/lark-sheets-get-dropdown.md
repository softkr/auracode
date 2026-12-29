
# sheets +get-dropdown (query a dropdown list)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +get-dropdown`.

Queries the dropdown list settings configured within a given range, including option values, whether multi-select, color mapping, etc.

## Commands

```bash
lark-cli sheets +get-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A2:A100"

lark-cli sheets +get-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A2:A100"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--range` | Yes | Range (e.g. `<sheetId>!A2:A100`) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `dataValidations[].conditionValues` — list of dropdown options
- `dataValidations[].ranges` — applied ranges
- `dataValidations[].options.multipleValues` — whether multi-select
- `dataValidations[].options.highlightValidData` — whether colored
- `dataValidations[].options.colorValueMap` — option color mapping

## See also

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — set up a dropdown list
- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — update a dropdown list
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — delete a dropdown list
