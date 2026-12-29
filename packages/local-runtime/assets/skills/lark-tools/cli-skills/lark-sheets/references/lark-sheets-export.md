
# sheets +export (export a spreadsheet)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +export`.

Features:

- Creates an export task and polls until it completes (up to about 30 seconds by default)
- Supports `xlsx` or `csv` export
- If `--output-path` is given, downloads directly and saves locally; otherwise outputs `file_token` for follow-up processing

## Commands

```bash
# Export as xlsx and save locally
lark-cli sheets +export --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --file-extension xlsx --output-path "./report.xlsx"

# Export as csv (sheet-id is required)
lark-cli sheets +export --spreadsheet-token "shtxxxxxxxx" \
  --file-extension csv --sheet-id "<sheetId>" --output-path "./report.csv"

# Do not download: only get the file_token
lark-cli sheets +export --spreadsheet-token "shtxxxxxxxx" --file-extension xlsx

# Preview parameters only (no request is sent)
lark-cli sheets +export --url "https://..." --file-extension xlsx --output-path "./report.xlsx" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--file-extension <ext>` | Yes | `xlsx` or `csv` |
| `--sheet-id <id>` | No | Worksheet ID (required when exporting `csv`; optional for `xlsx`) |
| `--output-path <path>` | No | Local save path; if given, downloads and saves automatically |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

- If `--output-path` is given: outputs `file_path/file_name/file_size`
- Otherwise: outputs `file_token/file_name/file_size`

## See also

- [lark-sheets-info](lark-sheets-info.md) — get the `sheet_id` first
- [lark-shared](../../lark-shared/SKILL.md)