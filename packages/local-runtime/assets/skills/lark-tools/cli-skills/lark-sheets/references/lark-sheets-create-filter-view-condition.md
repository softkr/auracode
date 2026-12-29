
# sheets +create-filter-view-condition (create a filter condition)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +create-filter-view-condition`.

Creates a filter condition on a given column of a filter view.

> [!CAUTION]
> This is a **write operation** —— you MUST confirm the intent of the user before running it.

## Commands

```bash
# Numeric filter: column E < 6
lark-cli sheets +create-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" \
  --condition-id "E" --filter-type "number" --compare-type "less" --expected '["6"]'

# Text filter: column G begins with a
lark-cli sheets +create-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" \
  --condition-id "G" --filter-type "text" --compare-type "beginsWith" --expected '["a"]'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |
| `--condition-id` | Yes | Column letter (e.g. `E`) |
| `--filter-type` | Yes | Filter type: `hiddenValue`, `number`, `text`, `color` |
| `--compare-type` | No | Comparison operator (e.g. `less`, `beginsWith`, `between`) |
| `--expected` | Yes | JSON array of filter values (e.g. `["6"]` or `["2","10"]`) |

## Output

JSON, containing `condition` (condition_id, filter_type, compare_type, expected).
