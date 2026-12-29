# base +dashboard-get

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Gets dashboard details (name, theme settings, list of all contained components). Mainly used to 1) check which components the dashboard has, 2) obtain component IDs for later edit/delete.

## Recommended command

```bash
lark-cli base +dashboard-get \
  --base-token VwGhb**************fMnod \
  --dashboard-id blkxxxxxxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--format <fmt>` | No | Output format |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "dashboard_id": "blkxxxxxxxxxxxx",
  "name": "Data analysis dashboard",
  "theme": {
    "theme_style": "default"
  },
  "blocks": [
    {
      "block_id": "chtxxxxxxxx",
      "block_name": "Total net profit",
      "block_type": "statistics"
    },
    {
      "block_id": "chtxxxxxxxx",
      "block_name": "Product category share",
      "block_type": "pie"
    }
  ]
}
```

## Return highlights

| Field | Type | Description |
|------|------|------|
| `dashboard_id` | string | Dashboard ID (e.g. `blkxxxxxxxxxxxx`)|
| `name` | string | Dashboard name |
| `theme.theme_style` | string | Theme style: `default` / `SimpleBlue` / `DarkGreen` / `summerBreeze` / `simplistic` / `energetic` / `deepDark` / `futuristic` |
| `blocks` | []object | Component list; each item includes `block_id` (component ID), `block_name` (name), `block_type` (type, e.g. `column`/`line`/`pie`)|

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
