# base +view-set-filter

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the filter configuration.

## Recommended command

```bash
lark-cli base +view-set-filter \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json '{"logic":"and","conditions":[["fld_status","intersects",["Doing"]],["fld_owner","intersects",[{"id":"ou_xxx"}]],["fld_end","empty"]]}'
```

## JSON structure

```json
{
  "logic": "and",
  "conditions": [
    ["fld_status", "intersects", ["Doing"]],
    ["fld_owner", "intersects", [{ "id": "ou_xxx" }]],
    ["fld_end", "empty"]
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
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/filter
```

## Return highlights

- Returns the updated filter configuration.

## Structure rules

- `logic`: optional, `and` / `or`, default `and`
- `conditions`: array, may be empty; each item must be `[field, operator, value?]`
- `field`: field id or field name, length `1..100`
- `operator`：`== != > >= < <= intersects disjoint empty non_empty`
- `value`: fill in according to field type; `value` may be omitted for `empty` / `non_empty`

### Typical `value` shapes

- `text` / `location` / `formula`: string
- `number` / `auto_number`: number
- `select`：`["Todo"]`
- `user` / `created_by` / `updated_by`：`[{ "id": "ou_xxx" }]`
- `link`：`[{ "id": "rec_xxx" }]`
- `checkbox`：`true` / `false`
- `datetime` / `created_at` / `updated_at`：`"ExactDate(YYYY-MM-DD)"`、`"Today"`、`"Tomorrow"`、`"Yesterday"`


## JSON Schema (original)

```json
{"type":"object","properties":{"logic":{"type":"string","enum":["and","or"],"default":"and","description":"Filter Condition Logic"},"conditions":{"type":"array","items":{"type":"array","minItems":3,"maxItems":3,"items":[{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},{"type":"string","enum":["==","!=",">",">=","<","<=","intersects","disjoint","empty","non_empty"],"description":"Condition operator"},{"anyOf":[{"not":{}},{"anyOf":[{"anyOf":[{"type":"string","description":"text & formula & location field support string as filter value"},{"type":"number","description":"number & auto_number(the underfly incremental_number) field support number as filter value"},{"type":"array","items":{"type":"string","description":"option name"},"description":"select field support one option: [\"option1\"] or multiple options: `[\"option1\", \"option2\"]` as filter value."},{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","description":"record id"}},"required":["id"],"additionalProperties":false},"description":"link field support record id list as filter value"},{"type":"string","description":"\ndatetime & create_at & updated_at field support relative and absolute filter value.\nabsolute:\n- \"ExactDate(yyyy-MM-dd)\"\nrelative:\n- Today\n- Tomorrow\n- Yesterday\n"},{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","description":"user id"}},"required":["id"],"additionalProperties":false},"description":"user field support user id list as filter value"},{"type":"boolean","description":"checkbox field support boolean as filter value"}]},{"type":"null"}]}]}],"description":"one condition expression. shape: [field_id, filter_operator, value]. when operator is \"empty\" or \"non_empty\", the value is not required."},"default":[]}},"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## Workflow


1. It is recommended to get the current state with `+view-get-filter` first, then make a minimal change.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ Conditions must use tuples; do not write the old `{"field_name":...,"operator":...}` object style any more.
- ⚠️ Do not force a value into `empty` / `non_empty`; for `select` / `user` / `link`, do not write a bare single value either.
- ⚠️ Date values must keep the `ExactDate(...)` wrapper; do not write a bare date string.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
- [lark-base-view-get-filter.md](lark-base-view-get-filter.md) — read filter
