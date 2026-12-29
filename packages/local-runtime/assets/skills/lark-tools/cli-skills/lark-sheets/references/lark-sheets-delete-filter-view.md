
# sheets +delete-filter-view (delete a filter view)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +delete-filter-view`.

> [!CAUTION]
> This is a **destructive write operation**. It cannot be recovered after deletion. You must confirm the intent of the user before executing.

## Commands

```bash
lark-cli sheets +delete-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url` | No | Spreadsheet URL |
| `--spreadsheet-token` | No | Spreadsheet token |
| `--sheet-id` | Yes | Worksheet ID |
| `--filter-view-id` | Yes | Filter view ID |
