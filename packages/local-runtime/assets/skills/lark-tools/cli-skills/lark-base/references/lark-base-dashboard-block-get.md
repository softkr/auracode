# base +dashboard-block-get

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow.

Gets the details of a single component of a dashboard (including the full data_config). Mainly used to 1) check the full configuration of a component, 2) understand the current configuration before editing a component.

## Recommended command

```bash
lark-cli base +dashboard-block-get \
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
| `--user-id-type <type>` | No | User ID type: open_id / union_id / user_id |
| `--format <fmt>` | No | Output format |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "Column chart",
    "type": "column",
    "data_config": {
      "table_name": "E-commerce transaction details",
      "series": [{"field_name": "Marketing cost", "rollup": "SUM"}],
      "group_by": [{"field_name": "Product category", "mode": "integrated"}]
    },
    "layout": {"x": 0, "y": 0, "w": 6, "h": 4}
  }
}
```

## Return highlights

| Field | Description                     |
|------|-------------------------------|
| `block.block_id` | Component ID                    |
| `block.name` | Component name                    |
| `block.type` | Component type (e.g. `column`/`line`/`pie`) |
| `block.data_config` | Data configuration (can be modified from this field when creating/editing components) |
| `block.layout` | Layout information (read-only, x/y/w/h coordinates and size) |

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
