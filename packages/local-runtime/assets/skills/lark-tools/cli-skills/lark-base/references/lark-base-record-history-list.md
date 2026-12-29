# base +record-history-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Queries the change history of a specified record. The currently runnable command is `+record-history-list`; there is no `+history-list` alias.

## Recommended command

```bash
# Query the latest page of history
lark-cli base +record-history-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx

# Specify the page size and page with a cursor
lark-cli base +record-history-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --page-size 30 \
  --max-version 123456
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID |
| `--record-id <id>` | Yes | Record ID |
| `--page-size <n>` | No | Entries per page, default `30`, maximum `50` |
| `--max-version <n>` | No | Paging cursor; use the `next_max_version` value returned by the previous page |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/record_history
```

- Query parameters: `table_id`, `record_id`, `page_size`, `max_version`.

## Return highlights

- Returns a list of record history entries (descending by version number, newest first), not the current value of the record.
- Each history entry contains the version number (`rev`), operator (`operator`), operation time (`create_time`, a Unix timestamp **in seconds**), operation type (`activity_type`) and list of field changes (`field_changes`).
- A field change contains the field ID, field name, field type, value before the change (`before`) and value after the change (`after`).
- Suited to finding who changed this record, when, and which fields.

### activity_type values

| Value | Meaning |
|------|------|
| `create` | Record created |
| `update` | Record edited |
| `delete` | Record deleted |

### Field types that do not appear in history

Changes to the following field types **do not appear** in `field_changes`:
- **Computed fields**: formula (formula), lookup (lookup)
- **System fields**: auto number, created time, creator, modified time, modifier

## Paging workflow

1. **First request**: do not pass `--max-version`; get the latest page.
2. **Check for a next page**: check the returned `has_more` field.
3. **Page**: if `has_more = true`, take the returned `next_max_version` value and pass it as `--max-version` in the next request.
4. **Stop**: stop when `has_more = false`.

## Workflow

1. First confirm that `table-id` and `record-id` both come from the same table.
2. Query the latest page first, then page back through earlier pages following the paging workflow.

## Pitfalls

- ⚠️ `+record-history-list` is an `+xxx-list` command, so do not call it concurrently; in batch execution, run strictly serially.
- ⚠️ Scanning the history of a whole table is not currently supported; only single-record history is.

## See also

- [lark-base-history.md](lark-base-history.md) — history index page
- [lark-base-record.md](lark-base-record.md) — record index page
