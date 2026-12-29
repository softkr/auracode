# base +view-set-group

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the group configuration.

## Recommended command

```bash
lark-cli base +view-set-group \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json '{"group_config":[{"field":"fldStatus","desc":false}]}'
```

## JSON structure

```json
{
  "group_config": [
    { "field": "fldStatus", "desc": false }
  ]
}
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |
| `--json <body>` | Yes | JSON object |

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/group
```

## Return highlights

- Returns the updated group configuration.

## Structure rules

- `group_config`: array, length `0..3`
- Each item:
  - `field`: field id or field name, length `1..100`
  - `desc`: optional, default `false`


## JSON Schema (original)

```json
{"type":"object","properties":{"group_config":{"type":"array","items":{"type":"object","properties":{"field":{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},"desc":{"type":"boolean","default":false,"description":"define how to sort group headers"}},"required":["field"],"additionalProperties":false},"minItems":0,"maxItems":3}},"required":["group_config"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. Prefer the field id, to avoid the effects of same-named fields and later renames.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ Grouping supports only `grid` / `kanban` / `gantt`.
- ⚠️ `group_config` holds at most 3 items; exceeding that fails immediately.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
- [lark-base-view-get-group.md](lark-base-view-get-group.md) — read group
