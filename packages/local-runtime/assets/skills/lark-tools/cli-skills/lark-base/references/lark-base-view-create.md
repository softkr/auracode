# base +view-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates one or more views.

## Recommended command

```bash
lark-cli base +view-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"In progress","type":"grid"}' 

lark-cli base +view-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '[{"name":"In progress","type":"grid"},{"name":"Calendar","type":"calendar"}]'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--json <body>` | Yes | View JSON object or array |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/views
```

## Return highlights

- Always returns a `views` array, even when only one view is created.

## Key rules

- `type` supports only `grid` `kanban` `gallery` `calendar` `gantt`.
- `/views` does not accept `type=form`; form creation goes through `/forms`.
- `name` is required, length `1..100`, and must be unique within the same table.

## JSON structure (`--json`)

Supports a single object or an array of objects:

```json
{ "name": "In progress", "type": "grid" }
```

```json
[
  { "name": "In progress", "type": "grid" },
  { "name": "Calendar", "type": "calendar" }
]
```


## JSON Schema (original)

```json
{"type":"object","properties":{"type":{"type":"string","enum":["grid","kanban","gallery","gantt","calendar"],"default":"grid","description":"view type"},"name":{"type":"string","minLength":1,"maxLength":100,"description":"View name"}},"required":["name"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. When creating several views in batch, submit them at once as an array to reduce repeated calls.
2. If the user wants to "see the field order of a view" or "see the visible fields", read the current `visible_fields` with `+view-get-visible-fields`.
3. If the user also asks for "field order of the view" or "visible fields", you MUST go on to call `+view-set-visible-fields` after creation to set `visible_fields`; `+view-create` itself does not handle field order/visibility configuration.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
