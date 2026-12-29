# base +dashboard-create

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Creates an empty dashboard. After successful creation, be sure to record the returned `dashboard_id`. It is needed later to add components and manage the dashboard.

## Core constraints

- **dashboard_id** is obtained from the create return value and used in later get/update/delete.

## Recommended command

```bash
# Create a dashboard
lark-cli base +dashboard-create \
  --base-token VwGhb**************fMnod \
  --name "Sales report"

# Create a dashboard (with a theme)
lark-cli base +dashboard-create \
  --base-token VwGhb**************fMnod \
  --name "Sales report" \
  --theme-style default
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--name <name>` | Yes | Dashboard name |
| `--theme-style <style>` | No | Theme style (see the enum values below) |
| `--dry-run` | No | Preview the API call without executing |

### theme-style enum values

| Value | Description |
|------|------|
| `default` | Default theme |
| `SimpleBlue` | Simple blue |
| `DarkGreen` | Dark green |
| `summerBreeze` | Summer breeze |
| `simplistic` | Simplistic |
| `energetic` | Energetic |
| `deepDark` | Dark color |
| `futuristic` | Futuristic |

## Return example

```json
{
  "dashboard_id": "blkxxxxxxxxxxxx",
  "name": "Data analysis dashboard",
  "theme": {
    "theme_style": "default"
  }
}
```

## Return highlights

| Field | Description |
|------|------|
| `dashboard_id` | Dashboard ID (e.g. `blkxxxxxxxxxxxx`). Needed for all later operations, so be sure to record it |
| `name` | Dashboard name |
| `theme.theme_style` | Theme style |

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
