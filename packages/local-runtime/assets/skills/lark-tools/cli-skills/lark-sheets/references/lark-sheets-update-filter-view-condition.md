
# sheets +update-filter-view-condition (update a filter condition)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +update-filter-view-condition`.

## Commands

```bash
lark-cli sheets +update-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" --condition-id "E" \
  --filter-type "number" --compare-type "between" --expected '["2","10"]'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |
| `--condition-id` | Yes | Column letter (e.g. `E`) |
| `--filter-type` | No | Filter type |
| `--compare-type` | No | Comparison operator |
| `--expected` | No | JSON array of filter values |
