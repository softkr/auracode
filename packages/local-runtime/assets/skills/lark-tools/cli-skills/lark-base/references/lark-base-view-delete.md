# base +view-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes a single view.

## Recommended command

```bash
lark-cli base +view-delete \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--view-id <id_or_name>` | Yes | View ID or view name |

## API input parameter details

**HTTP method and path:**

```
DELETE /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id
```

## Return highlights

- Returns the deletion success status and the target view identifier.

## Workflow


1. It is recommended to confirm the target view with `+view-get` first.
2. You MUST get confirmation from the user before deleting.

## Pitfalls

- ⚠️ High-risk write operation; a deleted field cannot be recovered.

## See also

- [lark-base-view.md](lark-base-view.md) — view index page
