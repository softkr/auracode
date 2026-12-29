
# sheets +replace (replace cells)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +replace`.

Finds and replaces cell content within a given range; supports options such as regex, case sensitivity and whole-cell matching.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Simple replace
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "hello" --replacement "world"

# Specified range + case-sensitive
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:C5" \
  --find "Hello" --replacement "World" --match-case

# Regex replace
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "\\d{4}-\\d{2}-\\d{2}" \
  --replacement "DATE" --search-by-regex

# Preview only
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "old" --replacement "new" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--sheet-id <id>` | Yes | Worksheet ID |
| `--find <text>` | Yes | Search text (a regular expression when `--search-by-regex` is enabled) |
| `--replacement <text>` | Yes | Replacement text |
| `--range <range>` | No | Search range (searches the whole worksheet if not passed) |
| `--match-case` | No | Case-sensitive |
| `--match-entire-cell` | No | Match the entire cell |
| `--search-by-regex` | No | Search using a regular expression |
| `--include-formulas` | No | Search within formulas |
| `--dry-run` | No | Only print parameters; do not execute the request |

## Output

JSON, containing `replace_result`:

- `matched_cells`: list of matched non-formula cells
- `matched_formula_cells`: list of matched formula cells
- `rows_count`: number of rows containing matches

## See also

- [lark-sheets-find](lark-sheets-find.md) — find cells (query only, no modification)
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
