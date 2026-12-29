# base +field-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists the fields of a table page by page.

## Recommended command

```bash
lark-cli base +field-list \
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
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields
```

## Return highlights

- Returns the field list and `offset / limit / count / total`.

## Pitfalls

- ⚠️ Do not call `+field-list` concurrently; when listing fields of several tables in batch, run strictly serially.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
