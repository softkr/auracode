# base +dashboard-update

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Updates the dashboard name or theme.

## Recommended command

```bash
lark-cli base +dashboard-update \
  --base-token VwGhb**************fMnod \
  --dashboard-id blkxxxxxxx \
  --name "New name" \
  --theme-style default
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--name <name>` | No | New name |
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
  "dashboard": {
    "dashboard_id": "blkxxxxxxxxxxxx",
    "name": "New name",
    "theme": {
      "theme_style": "default"
    }
  },
  "updated": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `dashboard` | Updated dashboard object |
| `dashboard.name` | New name (if updated)|
| `dashboard.theme.theme_style` | New theme (if updated)|
| `updated` | Whether the update succeeded |

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
