# base +workflow-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new automation workflow in a Base. Its status right after creation is `disabled`; call `+workflow-enable` to enable it.

## ⚠️ Required reading before running

Before creating a workflow, complete the following in order:

1. **Read this document first** to learn the `--json` parameter format and the requirement that `client_token` is mandatory
2. **Read [workflow-guide.md](lark-base-workflow-guide.md)** for **complete examples** of Loop, IfElseBranch, SwitchBranch and so on
3. **Refer to [workflow-schema.md](lark-base-workflow-schema.md)** to look up specific field definitions
4. **There is no need to call `+workflow-list` first**; creation does not depend on the list of existing workflows
5. **Call `+table-list` and `+field-list` as needed** to get table names and field names (call them only when needed)
6. **If there are single/multi-select fields, you can call the `+field-get` command** to get option details
7. **When calling the command, pass the body data directly through --json. Creating any temporary file is forbidden, that is, do not use --json @filename**

**Common errors**:
- ❌ Missing `client_token` → error: `client token is empty`
- ❌ Guessing the StepType → error: `unknown step type 'CreateTrigger'` (it should be `AddRecordTrigger`)
- ❌ Wrong field reference path → error: `prompt references an unknown reference`

> 💡 **Tip**: for complete examples of complex scenarios (loops, branches, multi-step combinations), read [workflow-guide.md](lark-base-workflow-guide.md) directly. This document covers only basic usage.

## Recommended command

```bash
lark-cli base +workflow-create \
  --base-token BascXxxxxx \
  --json '{"client_token":"1704067200","title":"Automatic new order notification","steps":[{"id":"trigger_1","type":"AddRecordTrigger","title":"Watch new orders","next":"action_1","data":{"table_name":"Orders","watched_field_name":"Order number"}},{"id":"action_1","type":"LarkMessageAction","title":"Send notification","next":null,"data":{"receiver":[{"value_type":"user","value":{"id":"ou_xxxx"}}],"send_to_everyone":false,"title":[{"value_type":"text","value":"New order alert"}],"content":[{"value_type":"text","value":"A new order has been received"}],"btn_list":[]}}]}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token of the Base (starts with `Basc`) |
| `--json <body>` | Yes | Workflow body JSON, containing `title` and `steps` |

## How to extract parameters from a link

Users usually provide a URL like this:

```
https://example.feishu.cn/base/<base_token>
```

- `--base-token`: the string after `/base/` (starts with `Basc`)

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/workflows
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base Token of the Base |

**Request Body（JSON）：**

| Field | Type | Required | Description |
|------|------|------|------|
| `client_token` | string | **Yes** | Idempotency key. Pass a unique random value on every creation (e.g. the timestamp `"1704067200"`) to prevent duplicate submission; an error is raised if it is missing |
| `title` | string | No | Workflow title |
| `steps` | WorkflowStep[] | No | List of steps |
| `user_id_type` | string | No | User ID type: `open_id` / `union_id` / `user_id`, default `open_id` |

> **The step data structure is very complex; see [lark-base-workflow-schema.md](lark-base-workflow-schema.md)**

**Request Body example:**
```json
{
  "client_token": "124131231421312312",
  "title": "Automatic new order notification",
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

## API output parameter details

**Response `data` field:**

| Field | Type | Description |
|------|------|------|
| `workflow_id` | string | Unique ID of the new workflow (starts with `wkf`) |
| `title` | string | Workflow title |
| `status` | string | Workflow status; always `disabled` when newly created |
| `steps` | WorkflowStep[] | Complete list of steps |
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
    "title": "Automatic new order notification",
    "status": "disabled",
    "steps": [...],
    "creator_id": "ou_xxxx",
    "updater_id": "ou_xxxx",
    "create_time": 1704067200,
    "update_time": 1704067200
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. Confirm `--base-token` and the workflow definition (the `--json` content) with the user
2. Run the command and report the returned `workflow_id` (starts with `wkf`)
3. Tell the user: the initial status of a new workflow is `disabled`, and `+workflow-enable --workflow-id <returned workflow_id>` must be called for it to take effect

## Pitfalls

> ⚠️ **【Important】client_token is mandatory**: if missing, `[code=800004006] client token is empty` is returned. This is **not a permission problem**; it is a **missing field in the JSON body**. Just pass a unique value on each request (e.g. `"$(date +%s)"` or `"1743078000"`)

- ⚠️ **Disabled by default after creation**: `status` is always returned as `disabled`, and `+workflow-enable` must additionally be called for the workflow to take effect; do not wrongly report "enabled as soon as created"
- ⚠️ **The id field in steps must be unique**: the `id` of each step is specified by the caller and must be unique within the workflow; the IDs referenced by `next` and `children.links[].to` must exist in the same steps array, otherwise the server returns `[2200] Internal Error`
- ⚠️ **Field type validation**: when setting a field value, `value_type` must match the actual type of the field:
   - **select type fields** (single select/multi-select/stage): you MUST use `option`; `text` cannot be used
     ```json
     // ✅ Correct
     { "field_name": "Region", "value": [{"value_type": "option", "value": {"name": "East China"}}] }
     // ❌ Wrong - raises the error valueType 'text' not allowed for fieldType '3'
     { "field_name": "Region", "value": [{"value_type": "text", "value": "East China"}] }
     ```
   - **field_watch_info of SetRecordTrigger** is subject to the same restriction: the value of a select type field must use `option`
     Common action outputs: `FindRecordAction` → `$.step_id.recordNum` (record count), `$.step_id.fieldRecords` (list of records found); `AddRecordAction` → `$.step_id.recordId`
- ⚠️ **Insufficient permission**: on `permission denied`, first confirm that the current identity (bot or user) has edit permission on the Base, then check whether the scope has been enabled. See the insufficient-permission handling procedure in [lark-shared](../../lark-shared/SKILL.md)
- ⚠️ **user_id_type**: for user-related `value_type: "user"`, pass an OpenID in the value field; the server parses it according to `user_id_type` (default `open_id`). To pass the `user_id` format, you must declare `"user_id_type": "user_id"` explicitly in the body

## See also

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — complete Workflow data structure
- [lark-base-workflow-update](lark-base-workflow-update.md) — full workflow update
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — enable a workflow
- [lark-base-workflow-list](lark-base-workflow-list.md) — list all workflows
- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
