# base +record-upsert

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a record, or updates a record when `--record-id` is given.

## Recommended command

```bash
lark-cli base +record-upsert \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"Project name":"Apollo","Status":"In progress"}' 

lark-cli base +record-upsert \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --json '{"Project name":"Apollo","Status":"In progress","Tags":["High priority","External dependency"],"Due date":"2026-03-24 10:00:00"}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--record-id <id>` | No | Update when passed; create when not passed |
| `--json <body>` | Yes | Record JSON object |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records
```

- With `--record-id`, it internally uses `PATCH /records/:record_id`.

## JSON value specification

- `--json` must be a **JSON object**.
- A key may be a field name or field ID, but use only one kind of identifier for the same field in one request to avoid duplicate-write conflicts.
- A value must match the field type; run `+field-list` first, then build the value.
- Recommended value shapes (common):
  - Text: `"Title"`
  - Number: `12.5`
  - Single select: `"Todo"`
  - Multi-select: `["A","B"]`
  - Checkbox: `true`
  - User: `[{"id":"ou_xxx"}]`
  - Linked record: `[{"id":"rec_xxx"}]`
  - Date: `"YYYY-MM-DD HH:mm:ss"` (e.g. `"2026-03-24 10:00:00"`)
- To clear a field, prefer passing `null` (when the field allows clearing).
- Do not write read-only fields such as formulas, lookups, created/updated time and creator/modifier.

**Correct (base +record-upsert)**

```json
{
  "Project name": "Apollo",
  "Status": "In progress",
  "Tags": ["High priority", "External dependency"],
  "Owner": [{ "id": "ou_xxx" }],
  "Due date": "2026-03-24 10:00:00"
}
```

## Return highlights

- On creation, returns `record` and `created: true`.
- On update, returns `record` and `updated: true`.

## Workflow


1. First determine whether this is an addition or a modification.

## Pitfalls

- ⚠️ `--json` must be an object; arrays are not supported.
- ⚠️ With `--record-id` it is always an update; without it it is always a creation. There is no automatic duplicate check.
- ⚠️ This is a write operation; you must confirm before running it.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — shortcut record value format specification (recommended)
