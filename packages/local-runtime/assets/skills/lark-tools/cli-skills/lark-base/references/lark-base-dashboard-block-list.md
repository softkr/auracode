# base +dashboard-block-list

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Lists all components (Block) of a dashboard page by page. Mainly used to 1) check which components the dashboard has, 2) obtain component IDs and types for later edit/delete.

## Recommended command

```bash
lark-cli base +dashboard-block-list \
  --base-token bascn***************CtadY \
  --dashboard-id blkxxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--page-size <n>` | No | Number per page, default 20, maximum 100 |
| `--page-token <token>` | No | Page marker |
| `--format <fmt>` | No | Output format: json / pretty / table / csv / ndjson |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "items": [
    {"block_id": "chtxxxxxxxx", "name": "Chart", "type": "column"},
    {"block_id": "chtxxxxxxxx", "name": "Total profit", "type": "statistics"}
  ],
  "total": 4,
  "has_more": false
}
```

## Return highlights

| Field | Description |
|------|------|
| `items` | Component list; each item includes `block_id` (ID), `name` (name), `type` (type)|
| `total` | Total number of components |
| `has_more` | Whether there are more components (if `true`, keep fetching with `page_token`)|

## Pitfalls

- Do not call `+dashboard-block-list` concurrently. When running in batch, run serially only.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
