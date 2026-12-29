# base +view-set-card

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the card configuration.

## Recommended command

```bash
lark-cli base +view-set-card \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json {"cover_field":"fld_cover"}
```

## JSON structure

```json
{
  "cover_field": "fld_cover"
}
```

```json
{
  "cover_field": null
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
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/card
```

## Return highlights

- Returns the updated card configuration.

## Structure rules

- `cover_field`: required. Field id or field name, length `1..100`; `null` may also be passed explicitly
- When not `null`, the field must be one that supports covers, which in practice means an `attachment` field
- Passing `null` clears the cover configuration


## JSON Schema (original)

```json
{"type":"object","properties":{"cover_field":{"anyOf":[{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},{"type":"null"}],"description":"cover field id or name. must be a attachment field"}},"required":["cover_field"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. It is recommended to get the current state with `+view-get-card` first, then modify it.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ Only `gallery` / `kanban` are supported.
- ⚠️ Not just any field can go into `cover_field`; plain text/number fields raise an error immediately.
- ⚠️ To clear the cover you MUST pass `null`; do not pass an empty string.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
- [lark-base-view-get-card.md](lark-base-view-get-card.md) — read card
