# base +table-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes a single table.

## Recommended command

```bash
lark-cli base +table-delete \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --yes
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |

## API input parameter details

**HTTP method and path:**

```
DELETE /open-apis/base/v3/bases/:base_token/tables/:table_id
```

## Return highlights

- Returns `deleted: true` and the `table_id / table_name` of the deleted target.

## Workflow

> This is a **high-risk write operation**. The CLI layer requires `--yes` to be passed explicitly; if the user has already clearly asked for the deletion and the target is unambiguous, run it directly with `--yes` and do not ask for another confirmation.

1. It is recommended to confirm the target with `+table-list` or `+table-get` first.
2. Ask a follow-up only when the target table is still unclear; if both the intent to delete and the target are clear, run it directly.

## Pitfalls

- ⚠️ High-risk irreversible operation.
- ⚠️ When deleting, passing `tbl_xxx` rather than the table name is strongly recommended.
- ⚠️ If you forget `--yes`, the CLI blocks the command.

## See also

- [lark-base-table.md](lark-base-table.md) — table index page
- [lark-base-table-list.md](lark-base-table-list.md) — list
