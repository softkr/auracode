# base +workflow-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Fully replaces the definition (`title` and/or `steps`) of an existing workflow in a Base. It uses PUT semantics, so the content passed in completely overwrites the original definition.

## ⚠️ Required reading before running

Before updating a workflow, complete the following in order:

1. **Read this document first** to understand the `--json` parameter format and the PUT full-overwrite semantics
2. **Read [workflow-guide.md](lark-base-workflow-guide.md)** for **complete examples** of Loop, IfElseBranch, SwitchBranch, etc. (the step structure is the same as in the create scenario)
3. **Refer to [workflow-schema.md](lark-base-workflow-schema.md)** to look up specific field definitions
4. **Call `+workflow-list` as needed** to get the workflow ID (starts with `wkf`)
5. **If you need to modify an existing workflow**, first call `+workflow-get` to export the current definition, then modify it from there

## Recommended command

```bash
lark-cli base +workflow-update \
  --base-token BascXxxxxx \
  --workflow-id wkfosaYTS1V6rhjF \
  --json '{"title":"New title","steps":[{"id":"trigger_1","type":"AddRecordTrigger","title":"Watch new orders","next":"action_1","data":{"table_name":"Orders","watched_field_name":"Order Number"}},{"id":"action_1","type":"LarkMessageAction","title":"Send notification","next":null,"data":{"receiver":[{"value_type":"user","value":{"id":"ou_xxxx"}}],"send_to_everyone":false,"title":[{"value_type":"text","value":"New order alert"}],"content":[{"value_type":"text","value":"A new order has been received"}],"btn_list":[]}}]}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token of the Base (starts with `Basc`) |
| `--workflow-id <id>` | Yes | Workflow ID (starts with `wkf`); can be obtained from `+workflow-list` |
| `--json <body>` | Yes | Workflow body JSON, containing `title` and/or `steps`|

## How to extract parameters from a link

Users usually provide a URL like this:

```
https://example.feishu.cn/base/<base_token>?table=<table_or_workflow_id>
```

- `--base-token`: the string after `/base/` (starts with `Basc`)
- `--workflow-id`: use the value after `?table=`; when it starts with `wkf`, it is a workflow_id

> ⚠️ **Watch the ID prefixes**: table_id starts with `tbl`, workflow_id starts with `wkf`.

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/workflows/:workflow_id
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base Token of the Base |
| `workflow_id` | Yes | Unique workflow identifier (starts with `wkf`) |

**Request Body（JSON）：**

| Field | Type | Required | Description |
|------|------|------|------|
| `title` | string | No | Workflow title |
| `steps` | WorkflowStep[] | No | List of steps (PUT semantics, full replacement) |
| `user_id_type` | string | No | User ID type: `open_id` / `union_id` / `user_id`, default `open_id` |

> **The step data structure is very complex; see [lark-base-workflow-schema.md](lark-base-workflow-schema.md)**

**Request Body example:**

```json
{
  "title": "Automatic new order notification (updated)",
  "steps": [
    {
      "id": "trigger_1",
      "type": "AddRecordTrigger",
      "title": "Watch new orders",
      "next": "action_1",
      "data": {
        "table_name": "Orders",
        "watched_field_name": "Order number"
      }
    },
    {
      "id": "action_1",
      "type": "LarkMessageAction",
      "title": "Send notification",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "New order alert" }],
        "content": [
          { "value_type": "text", "value": "A new order has been received. Customer: " },
          { "value_type": "ref", "value": "$.trigger_1.fldCustomerName" }
        ],
        "btn_list": []
      }
    }
  ]
}
```

> **Note**: Do not set the `children` field on Trigger and Action nodes. Only Branch (such as IfElseBranch, SwitchBranch) and System (such as Loop) nodes need `children` to describe branch or loop structures.

## API output parameter details

**Response `data` field:**

| Field | Type | Description |
|------|------|------|
| `workflow_id` | string | Unique workflow ID (starts with `wkf`) |
| `title` | string | Updated workflow title |
| `status` | string | Current status: `enabled` / `disabled` |
| `steps` | WorkflowStep[] | Complete list of steps (after the update) |
| `creator_id` | string | OpenID of the creator |
| `updater_id` | string | OpenID of the last modifier |
| `create_time` | number | Creation time (Unix timestamp in seconds) |
| `update_time` | number | Update time (Unix timestamp in seconds) |

## Return value

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfosaYTS1V6rhjF",
    "title": "Automatic new order notification (updated)",
    "status": "disabled",
    "steps": [...],
    "creator_id": "ou_xxxx",
    "updater_id": "ou_yyyy",
    "create_time": 1704067200,
    "update_time": 1704153600
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it. PUT semantics **completely overwrite** the existing workflow definition.

1. Confirm `--base-token` and `--workflow-id` (looking up the ID with `+workflow-list` first is recommended)
2. Confirm the complete content of `--json` — PUT overwrites everything, so omitting `steps` clears all steps
3. Run the command and report the returned `workflow_id` and `update_time`

## Pitfalls

- ⚠️ **PUT is a full overwrite**: what you pass is what gets written; if you pass only `title` without `steps`, the existing steps are cleared; to change only the title, use the PATCH API (there is currently no corresponding shortcut; refer to the API documentation and call it directly)
- ⚠️ **workflow_id prefix**: starts with `wkf`, extracted from `?table=wkf...` in the URL; confusing it with table_id (starts with `tbl`) causes `[2200] Internal Error`
- ⚠️ **The id fields in steps must be unique**: each step's `id` must be unique within the same workflow; IDs referenced by `next` and `children.links[].to` must exist in the steps array
- ⚠️ **Updating does not affect the enabled state**: `+workflow-update` does not change the workflow's `enabled/disabled` state; you must call `+workflow-enable` / `+workflow-disable` separately

## See also

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — Workflow data structure reference
- [lark-base-workflow-guide.md](lark-base-workflow-guide.md) — **complete examples, construction tips, common errors**
- [lark-base-workflow-create](lark-base-workflow-create.md) — create a workflow
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — enable a workflow
- [lark-base-workflow-list](lark-base-workflow-list.md) — list all workflows
- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
