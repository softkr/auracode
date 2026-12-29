# base +view-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists the views of a table page by page.

## Recommended command

```bash
lark-cli base +view-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --offset 0 \
  --limit 100
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--offset <n>` | No | Pagination offset, default `0` |
| `--limit <n>` | No | Page size, default `100`, range `1-200` |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/views
```

## Return highlights

- Returns the view list and `offset / limit / count / total`.

## Pitfalls

- ⚠️ Do not call `+view-list` concurrently; when listing the views of several tables in batch, run them only serially.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
