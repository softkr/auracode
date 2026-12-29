# base +view-set-timebar

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the timeline configuration.

## Recommended command

```bash
lark-cli base +view-set-timebar \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json {"start_time":"fld_start","end_time":"fld_end","title":"fld_title"}
```

## JSON structure

```json
{
  "start_time": "fld_start",
  "end_time": "fld_end",
  "title": "fld_title"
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
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/timebar
```

## Return highlights

- Returns the updated timeline configuration.

## Structure rules

- `start_time`: required. Field id or field name, length `1..100`
- `end_time`: required. Field id or field name, length `1..100`
- `title`: required. Field id or field name, length `1..100`
- `start_time` / `end_time` must be date-type fields supported by the time bar; currently fields such as `datetime` / `created_at` are the reference, and passing the field id is preferred
- `title` is usually given the primary field, to display the entry title


## JSON Schema (original)

```json
{"type":"object","properties":{"start_time":{"type":"string","minLength":1,"maxLength":100,"description":"start time field id or name (must be a datetime/created_at field)"},"end_time":{"type":"string","minLength":1,"maxLength":100,"description":"end time field id or name (must be a datetime/created_at field)"},"title":{"type":"string","minLength":1,"maxLength":100,"description":"title datasource field id or name"}},"required":["start_time","end_time","title"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. It is recommended to get the current state with `+view-get-timebar` first, then modify it.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ Only `calendar` / `gantt` are supported.
- ⚠️ `start_time` and `end_time` cannot take plain text, option or link fields.
- ⚠️ A nonexistent field or a wrong type fails immediately, so do not guess.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
- [lark-base-view-get-timebar.md](lark-base-view-get-timebar.md) — read timeline
