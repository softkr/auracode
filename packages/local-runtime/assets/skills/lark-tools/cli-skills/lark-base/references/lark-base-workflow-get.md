# base +workflow-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
> 💡 **Consult as needed:** if you need a deep understanding of the returned `steps` node structure, see [workflow-schema.md](lark-base-workflow-schema.md). Simple statistics (such as the node count) do not require reading the schema.

Gets the complete definition of a workflow: title, status, and all steps (steps) with their configuration.

## Recommended command

```bash
# Basic usage
lark-cli base +workflow-get \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx

# Specify the user ID type (format of the creator_id / updater_id fields)
lark-cli base +workflow-get \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx \
  --user-id-type open_id
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token of the Base, starting with `Basc` |
| `--workflow-id <id>` | Yes | Workflow ID, starting with `wkf` |
| `--user-id-type <type>` | No | Controls the user ID format returned in the `creator_id` / `updater_id` fields; enum values: `open_id` (default), `union_id`, `user_id` |

## How to extract parameters from a link

Users usually provide a URL like the following (copied from the automation management page of the Base):

```
https://xxx.feishu.cn/base/<base_token>?table=<table_id>&view=<view_id>
```

- `--base-token`: the string after `/base/` (starts with `Basc`)
- `--workflow-id`: starts with `wkf` and can be taken from the `+workflow-list` output; it is usually not directly exposed in the URL

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/workflows/:workflow_id
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base Token of the Base |
| `workflow_id` | Yes | Workflow ID (starts with `wkf`) |

**Query parameters:**

| Parameter | Required | Description |
|------|------|------|
| `user_id_type` | No | User ID type: `open_id` / `union_id` / `user_id` |

**Request Body:** none

## API output parameter details

**Response `data` field:**

| Field | Type | Description |
|------|------|------|
| `workflow_id` | string | Unique identifier of the Workflow, starting with `wkf` |
| `title` | string | Workflow title |
| `status` | string | Status: `enabled` (enabled) / `disabled` (disabled) |
| `creator_id` | string | Creator ID (format controlled by `user_id_type`) |
| `updater_id` | string | ID of the last modifier |
| `create_time` | string | Creation time (Unix timestamp, seconds) |
| `update_time` | string | Last update time (Unix timestamp, seconds) |
| `steps` | []step | List of steps; see below |

**steps element fields:**

| Field | Type | Description |
|------|------|------|
| `id` | string | Unique step ID |
| `type` | string | Step type; see [workflow-schema.md](lark-base-workflow-schema.md) |
| `title` | string | Step title |
| `children` | object | Child relationship edges; `children.links[]` carries the branch/loop/slot connections; for the structure see the schema |
| `children.links[].kind` | string | Relationship type: `if_true` / `if_false` / `case` / `loop_start` / `slot` |
| `children.links[].to` | string | Target node ID |
| `children.links[].label` | string | Optional label (e.g. `branch_1`, `tool`) |
| `children.links[].desc` | string | Optional semantic description |
| `next` | string \| null | ID of the linear successor node; `null` means the flow ends |
| `data` | object | Detailed step configuration; the structure varies with `type`; see [workflow-schema.md](lark-base-workflow-schema.md) |
| `meta` | object | Extended metadata; has values only for child nodes such as `APIHubAction` / `AIAgentLLMAction` / `AIAgentMCPAction` |

> For the complete enumeration of step types (`type`) and the `data` field structure of each type, see [lark-base-workflow-schema.md](lark-base-workflow-schema.md).

## Return value

On success, the command outputs JSON:

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfxxxxxx",
    "title": "Automatic new order notification",
    "status": "enabled",
    "creator_id": "ou_xxxx",
    "updater_id": "ou_xxxx",
    "create_time": "1704067200",
    "update_time": "1704153600",
    "steps": [
      {
        "id": "trigger_1",
        "type": "AddRecordTrigger",
        "title": "Watch new orders",
        "next": "action_1",
        "data": { "table_name": "Orders", "watched_field_name": "Order number" }
      },
      {
        "id": "action_1",
        "type": "LarkMessageAction",
        "title": "Send notification",
        "next": null,
        "data": { "..." : "..." }
      }
    ]
  }
}
```

## Pitfalls

- ⚠️ **Source of workflow_id**: `workflow_id` starts with `wkf` and is taken from the output of the `+workflow-list` command; it usually cannot be obtained from the URL, and do not mistake `table_id` (starts with `tbl`) for `workflow_id`
- ⚠️ **steps may be empty**: a workflow with no steps configured returns `steps` as an empty array; this does not mean the API is malfunctioning
- ⚠️ **The documentation marks the `title` field type as int**: this is a typo in the documentation; it is actually a string
- ⚠️ **API path version**: this API uses `base/v3`. The path MUST be extracted from the original documentation; filling it in with WebSearch is forbidden, otherwise you get a wrong path that causes `[2200] Internal Error`
- ⚠️ **Read-only API, the GET request body is nil**: passing `nil` for the body parameter of `baseV3Call` is correct, unlike the PATCH/POST write APIs

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — complete reference for the Workflow step data structure
- [lark-base-workflow-list.md](lark-base-workflow-list.md) — list all workflows (can be used to get workflow_id)
- [lark-base-workflow-create.md](lark-base-workflow-create.md) — create a workflow
- [lark-base-workflow-update.md](lark-base-workflow-update.md) — update a workflow
