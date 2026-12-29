
# sheets +get-filter-view-condition (get a filter condition)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +get-filter-view-condition`.

## Commands

```bash
lark-cli sheets +get-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" --condition-id "E"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |
| `--condition-id` | Yes | Column letter (e.g. `E`) |

## Output

JSON, containing `condition` (condition_id, filter_type, compare_type, expected).
