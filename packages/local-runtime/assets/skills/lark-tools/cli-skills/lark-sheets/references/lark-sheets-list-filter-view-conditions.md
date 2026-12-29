
# sheets +list-filter-view-conditions (list filter conditions)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +list-filter-view-conditions`.

Queries all filter conditions of a filter view.

## Commands

```bash
lark-cli sheets +list-filter-view-conditions --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |

## Output

JSON, containing `items[]` (condition_id, filter_type, compare_type, expected).
