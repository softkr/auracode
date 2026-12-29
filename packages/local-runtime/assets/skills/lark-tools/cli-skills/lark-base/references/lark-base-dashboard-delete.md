# base +dashboard-delete

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Deletes a dashboard (all its components are deleted with it and cannot be recovered).

## Recommended command

```bash
lark-cli base +dashboard-delete \
  --base-token VwGhb**************fMnod \
  --dashboard-id blkxxxxxxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "dashboard_id": "blkxxxxxxxxxxxx",
  "deleted": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `dashboard_id` | ID of the deleted dashboard |
| `deleted` | Whether deletion succeeded |

> [!CAUTION]
> This is a **write operation** and is **irreversible** — you must confirm with the user before running it. Deleting a dashboard also deletes all its components, which cannot be recovered.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
