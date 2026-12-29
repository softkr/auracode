# base +workflow-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists all automation workflows in a Base, using automatic pagination to fetch the full data.

## Recommended command

```bash
# List all workflows
lark-cli base +workflow-list \
  --base-token BascXxxxxx

# View only enabled workflows
lark-cli base +workflow-list \
  --base-token BascXxxxxx \
  --status enabled

# View only disabled workflows
lark-cli base +workflow-list \
  --base-token BascXxxxxx \
  --status disabled
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token of the Base (starts with `Basc`) |
| `--status <value>` | No | Status filter: `enabled` or `disabled`; returns all when not passed |
| `--page-size <n>` | No | Page size, default 100, maximum 100 |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/workflows/list
```

> ⚠️ **Note: the list API uses POST**, not GET.

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base Token of the Base |

**Request Body（JSON）：**

| Field | Type | Required | Description |
|------|------|------|------|
| `page_size` | int | No | Page size, default 20, maximum 100 |
| `page_token` | string | No | Page marker; leave empty on the first request, and when paging pass the `page_token` returned by the previous page |
| `status` | string | No | Status filter: `enabled` / `disabled` |

## API output parameter details

**Response `data` field:**

| Field | Type | Description |
|------|------|------|
| `has_more` | boolean | Whether there is more data |
| `page_token` | string | Token for the next page (returned when `has_more` is true) |
| `total` | int | Total number of matching workflows |
| `items` | []object | List of workflows |
| `items[].workflow_id` | string | Unique identifier of the workflow (starts with `wkf`) |
| `items[].title` | string | Workflow title |
| `items[].status` | string | Current status: `enabled` / `disabled` |
| `items[].trigger_type` | string | Trigger type, e.g. `AddRecordTrigger` |
| `items[].creator_id` | string | open_id of the creator |
| `items[].updater_id` | string | open_id of the last modifier |
| `items[].create_time` | int | Creation time, Unix timestamp in seconds |
| `items[].update_time` | int | Last update time, Unix timestamp in seconds |

## Return value

On success the command outputs JSON (all pages merged):

```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "workflow_id": "wkfxxxxxx",
        "title": "Automatic notification",
        "status": "enabled",
        "trigger_type": "AddRecordTrigger",
        "creator_id": "ou_xxxxx",
        "updater_id": "ou_yyyyy",
        "create_time": 1704067200,
        "update_time": 1704153600
      }
    ],
    "total": 1
  }
}
```

## ⚡ Performance tips
### Applicability by scenario
**✅ Scenarios that need list first**:
- Batch operations: enabling/disabling multiple workflows (list first, then batch enable/disable)
- Query statistics: counting scheduled-trigger workflows (list first, then filter)
- Modification operations: modifying a workflow with a given name (list first, find the workflow_id of the workflow with that name in the list, then get/update)
  **❌ Scenarios that do not need list first**:
- **Creating a workflow**: call `+workflow-create` directly; no need to list first
- Viewing the details of a specified workflow: if the workflow_id is known, call `+workflow-get` directly
### Caching strategy
When handling multiple workflows in the same session, call `+workflow-list` only once to get all results, then pick out the needed workflows from them to avoid repeated queries.

## Pitfalls

- ⚠️ **List uses POST, not GET**: `/workflows/list` is a POST API, and `page_token` goes in the Request Body, not in a Query parameter; this is a common pitfall
- ⚠️ **workflow_id prefix `wkf`**: the returned `workflow_id` starts with `wkf`; pass it as is to `+workflow-enable` / `+workflow-disable`, and do not confuse it with table_id (starts with `tbl`)
- ⚠️ **scope to be confirmed**: the internal documentation does not list the permission name. The code uses `base:workflow:read`, so if you get `[230013] permission denied`, verify the actual scope

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-base-workflow-enable-disable](lark-base-workflow-enable-disable.md) — enable/disable workflows
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
