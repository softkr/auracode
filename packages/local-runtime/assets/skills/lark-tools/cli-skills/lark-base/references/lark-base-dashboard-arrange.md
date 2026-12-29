# base +dashboard-arrange

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow

Automatically rearranges the layout of dashboard components. The server intelligently optimizes the layout according to the number and types of components.

## Usage scenarios

| Scenario | Description |
|------|------|
| **After building from scratch** | After creating a dashboard with `+dashboard-create` and `+dashboard-block-create`, the default layout may not look tidy, so rearranging the whole thing once with this command is recommended |
| **User explicitly asks** | When the user directly asks to rearrange or beautify the layout of an existing dashboard |

> [!CAUTION]
> - Automatically calling this command on an existing dashboard when the user has not explicitly asked is **not recommended**
> - The arrangement result is an **intelligent recommendation by the server** and may not fully match user expectations
> - Specific positions cannot be specified (e.g. “A in the first row, B in the second row”). The arrangement logic is **adaptive**

## Recommended command

```bash
# Basic usage
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--user-id-type <type>` | No | User ID type: open_id / union_id / user_id |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "dashboard_id": "blk_xxx",
  "name": "Data analysis",
  "blocks": [
    {
      "block_id": "chtbxxxx",
      "block_name": "Total sales",
      "block_type": "statistics",
      "layout": {
        "x": 0,
        "y": 0,
        "w": 6,
        "h": 6
      }
    },
    {
      "block_id": "chtbcrxxxx",
      "block_name": "Monthly trend",
      "block_type": "column",
      "layout": {
        "x": 6,
        "y": 0,
        "w": 6,
        "h": 6
      }
    }
  ],
  "arranged": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `blocks[].layout` | Layout information after rearranging, including x/y/w/h |
| `arranged` | Whether the rearrangement succeeded |

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
