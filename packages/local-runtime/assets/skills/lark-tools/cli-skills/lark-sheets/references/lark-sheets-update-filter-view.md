
# sheets +update-filter-view (update a filter view)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +update-filter-view`.

## Commands

```bash
lark-cli sheets +update-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" --range "<sheetId>!A1:J20"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |
| `--range` | No | New filter range |
| `--filter-view-name` | No | New display name |
