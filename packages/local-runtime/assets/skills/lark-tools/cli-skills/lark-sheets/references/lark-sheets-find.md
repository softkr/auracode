
# sheets +find (find cells)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
> **Scope note:** `sheets +find` is not a Drive search; it only finds cell content within one known spreadsheet. If you do not yet know which spreadsheet is the target, first locate the file with `docs +search` from [`lark-doc`](../../lark-doc/SKILL.md); `docs +search` results return the `SHEET` type directly, after which you come back to `sheets +info` / `sheets +find`.

Shortcut for this skill: `lark-cli sheets +find`.

Features:

- `--sheet-id` is required (getting it with `sheets +info` first is recommended)
- `--range` can be a full range (e.g. `<sheetId>!A1:D200`)
- If `--sheet-id` is passed, `--range` can also be just `A1:D200` or `C2`
- **Case-sensitive** by default; add `--ignore-case` to ignore case
- Optionally match by regular expression with `--search-by-regex`

## Commands

```bash
# Find in a given range (case-sensitive by default)
lark-cli sheets +find --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "Alice" --range "A1:H200"

# Case-insensitive
lark-cli sheets +find --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "Warehouse Management Revenue Report" --range "H1:H500" --ignore-case

# Regex search
lark-cli sheets +find --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "Warehouse Management Revenue Report" --range "H1:H500" --search-by-regex

# Preview parameters only (no request is sent)
lark-cli sheets +find --url "https://..." --sheet-id "<sheetId>" --find "xxx" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`; wiki URLs are supported) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID (obtainable with `+info`) |
| `--find <text>` | Yes | Content to find (string or regex) |
| `--range <range>` | No | Range (e.g. `<sheetId>!A1:D200`, or `A1:D200` / `C2` with `--sheet-id`); if omitted, searches the whole worksheet |
| `--ignore-case` | No | Ignore case (case-sensitive by default) |
| `--match-entire-cell` | No | Match the entire cell |
| `--search-by-regex` | No | Use regex |
| `--include-formulas` | No | Search formulas |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `matched_cells`
- `matched_formula_cells`
- `rows_count`

## See also

- [lark-sheets-info](lark-sheets-info.md)
- [lark-shared](../../lark-shared/SKILL.md)
