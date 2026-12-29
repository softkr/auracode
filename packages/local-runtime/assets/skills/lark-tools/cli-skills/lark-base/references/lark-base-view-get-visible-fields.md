# base +view-get-visible-fields

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets the visible field configuration.

## Recommended command

```bash
lark-cli base +view-get-visible-fields \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX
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
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/visible_fields
```

## Return highlights

- Returns the list of visible fields of the current view.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
