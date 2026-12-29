# base +view-set-sort

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the sort configuration.

## Recommended command

```bash
lark-cli base +view-set-sort \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json [{"field":"fld_priority","desc":true}]
```

## JSON structure

```json
[
  { "field": "fld_priority", "desc": true }
]
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |
| `--json <body>` | Yes | JSON object or array |

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/sort
```

## Return highlights

- Returns the updated sort configuration.

## Structure rules

- `sort_config`: array, length `0..10`
- Each item:
  - `field`: field id or field name, length `1..100`
  - `desc`: optional, default `false`
- `--json` accepts either an object `{"sort_config":[...]}` or an array `[...]` directly
- When an array is passed directly, the CLI automatically wraps it in `sort_config`


## JSON Schema (original)

```json
{"type":"array","items":{"type":"object","properties":{"field":{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},"desc":{"type":"boolean","default":false,"description":"define how to sort records"}},"required":["field"],"additionalProperties":false},"minItems":0,"maxItems":10,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. Prefer the field id, to avoid the effects of same-named fields and later renames.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ Sorting supports only `grid` / `kanban` / `gallery` / `gantt`.
- ⚠️ `sort_config` holds at most 10 items; exceeding that fails immediately.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
- [lark-base-view-get-sort.md](lark-base-view-get-sort.md) — read sort
