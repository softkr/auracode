
# sheets +set-dropdown (set up a dropdown list)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +set-dropdown`.

Configures dropdown options for the cells in a given range. **This is the prerequisite step for writing data in the `multipleValue` format**: in cells with no dropdown options configured, a `multipleValue` write becomes plain text.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Basic: set up a single-select dropdown
lark-cli sheets +set-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A2:A100" --condition-values '["Option 1", "Option 2", "Option 3"]'

# Multi-select + color highlighting
lark-cli sheets +set-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A2:A100" --condition-values '["Option 1", "Option 2", "Option 3"]' \
  --multiple --highlight --colors '["#1FB6C1", "#F006C2", "#FB16C3"]'

# Preview parameters only (no request is sent)
lark-cli sheets +set-dropdown --url "https://..." --range "..." --condition-values '...' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--range` | Yes | Range (e.g. `<sheetId>!A2:A100`), up to 5000 rows x 100 columns per call |
| `--condition-values` | Yes | JSON array of dropdown options (e.g. `'["Option 1","Option 2"]'`), up to 500, each ≤100 characters, commas not allowed |
| `--multiple` | No | Whether multi-select, default false |
| `--highlight` | No | Whether colored, default false |
| `--colors` | No | JSON array of RGB hex colors, must correspond one-to-one with `--condition-values` (required with `--highlight`) |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing `code` (0=success) and `msg`.

## Typical flow

```bash
# 1. Configure the dropdown options first
lark-cli sheets +set-dropdown --url "<url>" \
  --range "<sheetId>!J2:J100" --condition-values '["Option 1","Option 2"]' --multiple

# 2. Then write with multipleValue
lark-cli sheets +write --url "<url>" --sheet-id "<sheetId>" --range "J2" \
  --values '[[{"type":"multipleValue","values":["Option 1","Option 2"]}]]'
```

## See also

- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — update a dropdown list
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — query a dropdown list
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — delete a dropdown list
