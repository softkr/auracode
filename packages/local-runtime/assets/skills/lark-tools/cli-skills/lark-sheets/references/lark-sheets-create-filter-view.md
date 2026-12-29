
# sheets +create-filter-view (create a filter view)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +create-filter-view`.

Creates a filter view in a worksheet; up to 150 filter views per worksheet.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
lark-cli sheets +create-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "<sheetId>!A1:H14"

# Specify a name
lark-cli sheets +create-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "<sheetId>!A1:H14" --filter-view-name "My filter"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--range` | Yes | Filter range (e.g. `sheetId!A1:H14`) |
| `--filter-view-name` | No | Display name (up to 100 characters) |
| `--filter-view-id` | No | Custom 10-character alphanumeric ID (auto-generated if not passed) |

## Output

JSON, containing `filter_view` (filter_view_id, filter_view_name, range).

## See also

- [lark-sheets-list-filter-views](lark-sheets-list-filter-views.md) — query all filter views
- [lark-sheets-create-filter-view-condition](lark-sheets-create-filter-view-condition.md) — add a filter condition
