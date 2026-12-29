# base +table-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists the tables of a Base page by page.

## Recommended command

```bash
lark-cli base +table-list \
  --base-token app_xxx \
  --offset 0 \
  --limit 50
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--offset <n>` | No | Pagination offset, default `0` |
| `--limit <n>` | No | Page size, default `50`, range `1-100` |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables
```

## Return highlights

- Returns `items / offset / limit / count / total`.
- `items` is simplified to `table_id` and `table_name`.

## Pitfalls

- ⚠️ Do not call `+table-list` concurrently; when listing several Bases in batch, you MUST run serially.

## See also

- [lark-base-table.md](lark-base-table.md) — table index page
