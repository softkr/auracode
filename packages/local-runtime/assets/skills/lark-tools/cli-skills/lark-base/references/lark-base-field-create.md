# base +field-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a single field.

## Minimal Agent workflow

1. First decide whether it is a `formula` / `lookup`.
2. If it is: read the corresponding guide first.
3. Do not create formula / lookup fields directly before reading the guide.
4. After reading the guide, build `--json` and create the field.
5. For a cross-table formula / lookup, also query the structure of the **target table**.

## Recommended command

```bash
lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"Budget","type":"number","precision":2}' 

lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"Status","type":"select","multiple":false,"options":[{"name":"Todo","hue":"Blue","lightness":"Lighter"},{"name":"Done","hue":"Green","lightness":"Light"}]}'

lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"Owner","type":"user","multiple":false,"description":"Marks the person directly responsible for the record. For collaboration conventions, see [Team field conventions](https://example.com/field-spec)"}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--json <body>` | Yes | Field property JSON object |
## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/fields
```

## JSON value specification

- `--json` must be a **JSON object**; pass the field definition directly at the top level. Do not wrap it in another layer.
- The top level includes at least `name` and `type`.
- If a field description is needed, pass `description` directly. Plain text and Markdown links are supported, e.g. `For collaboration conventions, see [Team field conventions](https://example.com/field-spec)`.
- Required sub-fields differ by `type`:
  - `select`: use `multiple` + `options` (pass only `name/hue/lightness` in `options`; do not pass `id`).
  - `link`: `link_table` is required; `bidirectional` and `bidirectional_link_field_name` are optional.
  - `formula`: `expression` is required. Read the formula guide first, then create.
  - `lookup`: `from`, `select` and `where` are required. Read the lookup guide first, then create.

**Correct (base +field-create)**

```json
{
  "name": "Status",
  "type": "select",
  "multiple": false,
  "options": [
    { "name": "Todo", "hue": "Blue", "lightness": "Lighter" },
    { "name": "Done", "hue": "Green", "lightness": "Light" }
  ]
}
```

**Field description example**

```json
{
  "name": "Owner",
  "type": "user",
  "multiple": false,
  "description": "Marks the person directly responsible for the record. For collaboration conventions, see [Team field conventions](https://example.com/field-spec)"
}
```

## Return highlights

- Returns `field` and `created: true`.

## Workflow


1. For formula / lookup fields you MUST read the corresponding guide first; do not create them directly before reading it.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ When `type` is `formula` or `lookup`, read the corresponding guide first, then create.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut field JSON specification (recommended)
- [formula-field-guide.md](formula-field-guide.md) — formula guide (required reading before creating formulas)
- [lookup-field-guide.md](lookup-field-guide.md) — lookup guide (required reading before creating lookups)
