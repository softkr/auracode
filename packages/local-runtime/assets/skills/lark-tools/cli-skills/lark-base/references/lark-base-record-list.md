# base +record-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists the records of a table page by page; can filter by view and trim returned columns by field.

> Prefer `+record-list` by default. Use [lark-base-record-search.md](lark-base-record-search.md) only when the user has given an explicit search keyword.

## Key returned fields

| Field | Type | Description |
|------|------|------|
| `has_more` | boolean | Whether there is a next page of data; `true` means you can keep paging, `false` means the last page has been reached |
| `query_context.record_scope` | string | Record scope: `all_records` (whole table) or `view_filtered_records` (filtered by view) |
| `query_context.field_scope` | string | Field scope: `selected_fields` (`--field-id` passed explicitly) / `view_visible_fields` (`--field-id` not passed, based on the fields visible in the view) / `all_fields` (`--field-id` not passed and no view restriction) |

## Returned field priority

- Priority of `query_context.field_scope`: `selected_fields`(explicit `--field-id`) > `view_visible_fields`(view visible fields) > `all_fields`(table all fields).

## On-demand paging rules

1. First run `+record-list` once to get the first batch of results.
2. Check the returned `has_more`.
3. Continue to the next page only when all of the following conditions are met:
   - `has_more = true`
   - The user question needs more data (e.g. “export everything”, “detailed statistics over all data”, “keep loading the next page”)
4. If the user only wants partial results (e.g. “just the first 20 for now”, “show sample data first”), do not page further even if `has_more = true`.
5. When paging further, increase `offset` by the number of entries already read, and continue until the user requirement is met or `has_more = false`.

## Recommended command

```bash
lark-cli base +record-list \
  --base-token XXXXXX \
  --table-id tblXXX \
  --offset 0 \
  --limit 100

lark-cli base +record-list \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX \
  --field-id fldStatus \
  --field-id "Project name" \
  --offset 0 \
  --limit 50
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id>` | No | View ID; when passed, only the results of that view are read |
| `--field-id <id_or_name>` | No | Field ID or field name; pass `--field-id` several times to trim the returned columns |
| `--offset <n>` | No | Pagination offset, default `0` |
| `--limit <n>` | No | Page size, default `100`, range `1-200` (maximum `200`; exceeding it is an error) |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/records
```

- The query parameters include `view_id / field_id(repeatable) / offset / limit`.


## Pitfalls

- ⚠️ Do not call `+record-list` concurrently; when fetching several views or tables in batch, you MUST run serially.
- ⚠️ `--limit` is at most `200`; do not pass values above `200`.
- ⚠️ When paging, decide whether to keep requesting primarily from the returned `has_more`; do not blindly prefetch all data.
- ⚠️ `--field-id` accepts a field ID or field name.
- ⚠️ Preferably put complex filters into a view, then read with `--view-id`.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
- [lark-base-view-set-filter.md](lark-base-view-set-filter.md) — configure filters
