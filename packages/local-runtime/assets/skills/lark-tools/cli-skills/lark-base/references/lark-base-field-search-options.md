# base +field-search-options

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Searches the candidate options of a single-select / multi-select field.

## Recommended command

```bash
lark-cli base +field-search-options \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_status \
  --keyword Done \
  --offset 0 \
  --limit 30
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--field-id <id_or_name>` | Yes | Field ID or field name |
| `--keyword <text>` | No | Search keyword; maps to `query` in the API |
| `--offset <n>` | No | Pagination offset, default `0` |
| `--limit <n>` | No | Page size, default `30` |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id/options
```

## Return highlights

- Returns `options`, `total`, and the echoed `field_id / field_name / keyword`.

## Pitfalls

- ⚠️ Applies only to fields that have an option set; plain text / number fields have no searchable options.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
