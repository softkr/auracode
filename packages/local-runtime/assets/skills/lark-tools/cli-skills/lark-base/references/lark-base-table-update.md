# base +table-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Renames a table.

## Recommended command

```bash
lark-cli base +table-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --name "Key customer list"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--name <name>` | Yes | New table name |

## API input parameter details

**HTTP method and path:**

```
PATCH /open-apis/base/v3/bases/:base_token/tables/:table_id
```

## Return highlights

- Returns `table` and `updated: true`.
- Currently only renaming is supported.

## Workflow


1. It is recommended to confirm the target table with `+table-get` first.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.

## See also

- [lark-base-table.md](lark-base-table.md) — table index page
- [lark-base-table-get.md](lark-base-table-get.md) — get table details
