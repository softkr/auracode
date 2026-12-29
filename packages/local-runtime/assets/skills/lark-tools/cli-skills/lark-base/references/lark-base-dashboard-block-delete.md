# base +dashboard-block-delete

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Deletes one component (Block) of a dashboard. It cannot be recovered.

## Recommended command

```bash
lark-cli base +dashboard-block-delete \
  --base-token bascn***************CtadY \
  --dashboard-id blkxxx \
  --block-id chtxxxxxxxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--block-id <id>` | Yes | Block ID |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "block_id": "chtxxxxxxxx",
  "deleted": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `block_id` | ID of the deleted component |
| `deleted` | Whether deletion succeeded |

> [!CAUTION]
> This is a **write operation** and is **irreversible** — you must confirm with the user before running it.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
