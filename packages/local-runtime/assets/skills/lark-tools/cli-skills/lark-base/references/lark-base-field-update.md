# base +field-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates an existing field.

## Recommended command

```bash
lark-cli base +field-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx \
  --json '{"name":"Status","type":"select","multiple":false,"options":[{"name":"Todo","hue":"Blue","lightness":"Lighter"},{"name":"Doing","hue":"Orange","lightness":"Light"},{"name":"Done","hue":"Green","lightness":"Light"}]}'

lark-cli base +field-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx \
  --json '{"name":"Owner","type":"user","multiple":false,"description":"Marks the person directly responsible for the record. For collaboration conventions, see [Team field conventions](https://example.com/field-spec)"}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--field-id <id_or_name>` | Yes | Field ID or field name |
| `--json <body>` | Yes | Field property JSON object |
## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id
```

## JSON value specification

- `--json` must be a **JSON object**; pass the field definition directly at the top level.
- The update semantics are `PUT` (full replacement of the field configuration), so do not pass only scattered fragments; include at least `name` and `type` explicitly, and fill in all key settings required by that type.
- If a field description is needed, pass `description` directly. Plain text and Markdown links are supported, e.g. `For collaboration conventions, see [Team field conventions](https://example.com/field-spec)`.
- When updating `select`: `options` is still passed as an array of objects; avoid mixing in invalid fields.
- `link` update restrictions:
  - A non-`link` field cannot be changed to `link`, and a `link` field cannot be changed to non-`link`.
  - `bidirectional` of an existing `link` field cannot be changed.

**Recommended update example**

```json
{
  "name": "Status",
  "type": "select",
  "multiple": false,
  "options": [
    { "name": "Todo", "hue": "Blue", "lightness": "Lighter" },
    { "name": "Doing", "hue": "Orange", "lightness": "Light" },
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

- Returns `field` and `updated: true`.

## Workflow


1. It is recommended to fetch the current state with `+field-get` first, then make a minimal change.
2. For `formula/lookup` types, read the corresponding guide before updating.

## Pitfalls

- ⚠️ This is a full update of the field properties, not a patch.
- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ When `type` is `formula` or `lookup`, read the corresponding guide before running it.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
- [lark-base-field-get.md](lark-base-field-get.md) — get a field
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut field JSON specification (recommended)
- [formula-field-guide.md](formula-field-guide.md) — formula guide (required reading before updating formulas)
- [lookup-field-guide.md](lookup-field-guide.md) — lookup guide (required reading before updating lookups)
