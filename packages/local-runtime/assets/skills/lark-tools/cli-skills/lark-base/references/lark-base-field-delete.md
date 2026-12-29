# base +field-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes a single field.

## Recommended command

```bash
lark-cli base +field-delete \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx \
  --yes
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
DELETE /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id
```

## Return highlights

- Returns `deleted: true` and the target field identifier.

## Workflow

> This is a **high-risk write operation**. The CLI layer requires `--yes` to be passed explicitly; if the user has already clearly asked for the deletion and the target is unambiguous, run it directly with `--yes` and do not ask for another confirmation.

1. It is recommended to confirm the target field with `+field-get` or `+field-list` first.
2. Ask a follow-up only when the target field is still unclear; if both the intent to delete and the target are clear, run it directly.

## Pitfalls

- ⚠️ High-risk write operation; a deleted field cannot be recovered.
- ⚠️ If you forget `--yes`, the CLI blocks the command.

## See also

- [lark-base-field.md](lark-base-field.md) — field index page
