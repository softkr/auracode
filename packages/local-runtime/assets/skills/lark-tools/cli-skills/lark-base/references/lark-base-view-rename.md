# base +view-rename

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Renames a view.

## Recommended command

```bash
lark-cli base +view-rename \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --name "Customers in progress"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |
| `--name <name>` | Yes | New view name |

## API input parameter details

**HTTP method and path:**

```
PATCH /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id
```

## Return highlights

- Returns the updated `view` data.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
