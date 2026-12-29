# base +record-search

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Searches records by keyword. The CLI passes the request body through via `--json`.

## Applicable scenarios

- When records need to be searched by keyword.
- When the user has already provided an explicit search keyword (`keyword`).
- When `view_id / select_fields` must be passed along to control the search scope and returned fields.
- Not for aggregate statistics. When SUM/AVG/COUNT/MAX/MIN are involved, use `+data-query`.

## Recommended command

```bash
lark-cli base +record-search \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"keyword":"Created","search_fields":["Title","fld_owner"],"offset":0,"limit":100}'

lark-cli base +record-search \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"view_id":"vewXXX","keyword":"Alice","search_fields":["Title","Owner"],"select_fields":["Title","Owner","Status"],"offset":0,"limit":50}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--json <object>` | Yes | Search request body JSON (for structure requirements see “JSON requirements” below) |

## Key returned fields

| Field | Type | Description |
|------|------|------|
| `query_context.record_scope` | string | Record scope: `all_records` (whole table) / `view_filtered_records` (limited to view records by `view_id`) |
| `query_context.field_scope` | string | Field scope: `selected_fields` (`select_fields` passed explicitly) / `view_visible_fields` (`select_fields` not passed, based on the fields visible in the view) / `all_fields` (`select_fields` not passed and no view restriction) |
| `query_context.search_scope` | string | Set of fields that actually took part in the search, in a format like `fieldTitle(Title), fieldOwner(Owner)` |

## API input parameter details

**HTTP method and path:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/search
```

### JSON format requirements

| Field | Required | Type | Constraint |
|------|------|------|------|
| `view_id` | No | string | When passed, searches only within that view and by default returns results based on the visible fields of that view |
| `keyword` | Yes | string | Must not be empty; minimum length `1` |
| `search_fields` | Yes | string[] | Array length `1-20`; each item is a field `field_id` or field name, and the keyword is searched in these fields |
| `select_fields` | No | string[] | Array length `<=50`; each item is a field `field_id` or field name |
| `offset` | No | int | `>=0`, default `0` |
| `limit` | No | int | `1-200`, default `10` |

## Pitfalls

- ⚠️ `+record-search` is for retrieval, not aggregate analysis. For aggregation use `+data-query`.
- ⚠️ Some fields do not support search (e.g. `attachment`, `link`). Passing them usually raises no error, but the corresponding records may not be matched.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
- [lark-base-record-list.md](lark-base-record-list.md) — paged list reading
- [lark-base-data-query.md](lark-base-data-query.md) — aggregate analysis
