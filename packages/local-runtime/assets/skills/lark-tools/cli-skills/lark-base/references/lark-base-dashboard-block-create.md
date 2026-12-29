# base +dashboard-block-create

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow
> **Key:** before creating, you must read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the component types and the data_config structure

Creates one component (Block) in a dashboard.

## Core constraints

- **`type` cannot be changed after creation**, so be sure to choose correctly when creating
- **The `data_config` structure varies by `type`**, and fields differ per component type. **⚠️ You must read [dashboard-block-data-config.md](dashboard-block-data-config.md) to learn how to build it**
- **Components must be created serially**; concurrent execution is not allowed

## Recommended command

```bash
# Simple example: create a metric card (record count statistic)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "Total record count" \
  --type statistics \
  --data-config '{"table_name":"Orders","count_all":true}'

# Text component example (Markdown rich text)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "Description text" \
  --type text \
  --data-config '{"text":"# Title\n## Subtitle\n**Bold** *Italic* ~~Deleted~~\n1. List1\n2. List2"}'

# Pass complex configurations through a file
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "Sales trend" \
  --type line \
  --data-config @config.json
```

For the full procedure, see “Scenario 1: Create a dashboard from scratch” in [lark-base-dashboard.md](lark-base-dashboard.md)

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID (obtained from `+dashboard-list/get`) |
| `--name <name>` | **Yes** | Component name (duplicates allowed) |
| `--type <type>` | **Yes** | Component type, see the enum values below. **The data_config structure differs per type**. Common values: `column` (column chart), `line` (line chart), `pie` (pie chart), `statistics` (metric card), `text` (text) |
| `--data-config <json>` | No | Data configuration JSON, **the structure varies by type**. **⚠️ You must read [dashboard-block-data-config.md](dashboard-block-data-config.md) to learn how to build it**. Local validation runs on create; on update the backend validates |
| `--user-id-type <type>` | No | User ID type, used when a filter involves user fields |
| `--dry-run` | No | Preview the API call without executing |

### type enum values

| Value | Description |
|----|------|
| `column` | Column chart |
| `bar` | Bar chart |
| `line` | Line chart |
| `pie` | Pie chart |
| `ring` | Donut chart |
| `area` | Area chart |
| `combo` | Combo chart |
| `scatter` | Scatter chart |
| `funnel` | Funnel chart |
| `wordCloud` | Word cloud |
| `radar` | Radar chart |
| `statistics` | Metric card |
| `text` | Text (Markdown supported) |

## Return example

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "Total record count",
    "type": "statistics",
    "data_config": {
      "table_name": "E-commerce transaction details",
      "count_all": true
    }
  },
  "created": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `block.block_id` | Component ID. Needed for later edit/delete, so be sure to record it |
| `block.name` | Component name |
| `block.type` | Component type |
| `block.data_config` | Data configuration actually created (may include defaults added automatically by the backend)|
| `created` | Whether creation succeeded |

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.


## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
- [dashboard-block-data-config.md](dashboard-block-data-config.md) — data_config structure, chart types, filter rules
