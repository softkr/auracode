# base +field-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets the full configuration of a single field.

## Recommended command

```bash
lark-cli base +field-get \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--field-id <id_or_name>` | Yes | Field ID or field name |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id
```

## Return highlights

- Returns the full field configuration, suitable as the baseline before an update.

## Pitfalls

- ⚠️ When fields share a name, prefer passing `fld_xxx`.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
