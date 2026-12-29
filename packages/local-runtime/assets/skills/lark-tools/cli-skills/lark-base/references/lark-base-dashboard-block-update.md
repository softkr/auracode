# base +dashboard-block-update

> **Prerequisite:** first read [lark-base-dashboard.md](lark-base-dashboard.md) to understand the overall workflow
> **Key:** before updating, you must read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the data_config structure and update rules

Updates the name or data configuration of a dashboard component.

## Core constraints

- **`type` and `layout` cannot be modified** — only `name` and `data_config` can be updated.
- **`data_config` is merged by top-level key** — pass only the top-level fields to modify, and fields you do not pass keep their original values. However, the inside of each field is replaced entirely (e.g. passing a new `filter` completely overwrites the old `filter`).
- **Choose one of `series` and `count_all`** — at least one must be provided.
- **Tables use name, not ID** — `table_name` corresponds to the table name (e.g. “Orders”), not `table_id`.
- **`user_id_type`** is meaningful only when a filter involves user fields.

> [!TIP]
> The CLI lightly validates and normalizes `data_config` by default. If you need to accommodate a special case, you can skip it by adding `--no-validate`.

## Recommended command

```bash
# Example 1: update the component name
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --name "New name"

# Example 2: update the data configuration (pass only the fields to change; fields not passed keep their original values)
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --data-config '{"filter":{"conjunction":"and","conditions":[{"field_name":"Status","operator":"is","value":"Done"}]}}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--dashboard-id <id>` | Yes | Dashboard ID |
| `--block-id <id>` | Yes | Block ID |
| `--name <name>` | No | New name |
| `--data-config <json>` | No | Data configuration JSON. **The structure varies by the `type` of the block**. **⚠️ You must read [dashboard-block-data-config.md](dashboard-block-data-config.md) to learn how to build it** |
| `--user-id-type <type>` | No | User ID type, used when a filter involves user fields |
| `--no-validate` | No | Skip local validation of data_config (for compatibility with special cases) |
| `--dry-run` | No | Preview the API call without executing |

## Return example

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "New name",
    "type": "column",
    "data_config": {
      "table_name": "Orders",
      "series": [{"field_name": "Amount", "rollup": "SUM"}],
      "group_by": [{"field_name": "Category", "mode": "integrated"}]
    }
  },
  "updated": true
}
```

## Return highlights

| Field | Description |
|------|------|
| `block.block_id` | Component ID |
| `block.name` | Name after the update |
| `block.type` | Component type (cannot be modified)|
| `block.data_config` | Data configuration after the update |
| `updated` | Whether the update succeeded |

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

## See also

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard module guide
- [dashboard-block-data-config.md](dashboard-block-data-config.md) — data_config structure, chart types, filter rules
