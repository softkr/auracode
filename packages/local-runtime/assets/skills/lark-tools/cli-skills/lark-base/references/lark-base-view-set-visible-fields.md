# base +view-set-visible-fields

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the list of visible fields of a view (also controls the field order in the view).

## Recommended command

```bash
lark-cli base +view-set-visible-fields \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX \
  --json '{"visible_fields":["Title","fldXXX"]}'
```

## JSON structure

```json
{
  "visible_fields": ["Title", "fldXXX"]
}
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |
| `--json <body>` | Yes | JSON object, which must include `visible_fields` |

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/visible_fields
```

**API body format:**

```json
{
  "visible_fields": ["Title", "fldXXX"]
}
```

## Return highlights

- Returns the visible field list and order (`primaryField` is forced to the top).

## Structure rules

- `visible_fields`: array of strings; each item is a field id or field name
- The array order controls the field order of the view; the primary field `primaryField` must be present and first, otherwise the API forcibly moves it to first place
- You MUST pass an object to `--json`: `{ "visible_fields": [...] }`

## Workflow

1. When the user asks to "change the field order" or "set the visible fields", use this command directly.
2. Preferring the field id is recommended, to avoid ambiguity from duplicate field names or later renames.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ The final result of the API is affected by the backend rule that forces `primaryField` to be shown, so the returned order may differ from the array passed in.
- ⚠️ When passing field names, they must exactly match the real field names of the current table.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
