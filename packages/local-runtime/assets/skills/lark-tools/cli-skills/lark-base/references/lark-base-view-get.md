# base +view-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets the basic information of a view.

## Recommended command

```bash
lark-cli base +view-get \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id
```

## Return highlights

- Returns the basic configuration of the view.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
