# base +dashboard-list

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Lists all dashboards of one Base page by page. Mainly used to 1) check which dashboards currently exist, 2) obtain dashboard_id for later operations (adding components, getting details, etc.).

## Core constraints

- Do not call `+dashboard-list` concurrently. When querying multiple Bases in batch, you must run serially.

## Recommended command

```bash
lark-cli base +dashboard-list \
  --base-token VwGhb**************fMnod
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--page-size <n>` | No | Number per page |
| `--page-token <token>` | No | Page marker |
| `--format <fmt>` | No | Output format: json / pretty / table / csv / ndjson |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "items": [
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "Product overview dashboard"},
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "Orders overview dashboard"},
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "Sales data analysis dashboard"}
  ],
  "total": 3,
  "has_more": false
}
```

## Return highlights

| Field | Description |
|------|------|
| `items` | Dashboard list; each item includes `dashboard_id` (ID) and `name` (name)|
| `total` | Total number |
| `has_more` | Whether there is a next page (if `true`, keep fetching with `page_token`)|

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
