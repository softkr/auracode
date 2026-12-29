# base +workflow-disable

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Disables an automation workflow in a Base.

## Recommended command

```bash
lark-cli base +workflow-disable \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token of the Base (starts with `Basc`) |
| `--workflow-id <id>` | Yes | Workflow ID (starts with `wkf`) |

## How to extract parameters from a link

Users usually provide a URL like this:

```
https://example.feishu.cn/base/<base_token>?table=<table_or_workflow_id>
```

- `--base-token`: the string after `/base/` (starts with `Basc`)
- `--workflow-id`: use the value after `?table=`; when it starts with `wkf`, it is a workflow_id

> ⚠️ **Take care to distinguish ID prefixes**: table_id starts with `tbl` and workflow_id starts with `wkf`; both appear in the `?table=` parameter of the URL, so you must tell them apart by prefix.

## API input parameter details

**HTTP method and path:**

```
PATCH /open-apis/base/v3/bases/:base_token/workflows/:workflow_id/disable
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base Token of the Base |
| `workflow_id` | Yes | Unique identifier of the workflow |

**Request Body:** none

## API output parameter details

**Response `data` field:**

| Field | Type | Description |
|------|------|------|
| `workflow_id` | string | Unique identifier of the workflow |
| `status` | string | Latest status after the operation; always `disabled` |

## Return value

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfxxxxxx",
    "status": "disabled"
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. Confirm `--base-token` and `--workflow-id` with the user
2. Run the command
3. Report the returned `status` field and confirm its value is `disabled`

## Pitfalls

- ⚠️ **Source of workflow_id**: workflow_id starts with `wkf` and is extracted from the `?table=wkf...` parameter of the URL. It is not the table_id of a table (starts with `tbl`); confusing them causes `[2200] Internal Error`
- ⚠️ **Verb at the end of the API path**: `/disable` is the last segment of the path, not a body field; leaving out this suffix hits the wrong API
- ⚠️ **PATCH body must not be nil**: although the API has no request body, you still need to pass an empty object `{}`; otherwise the server may return `server time out error`
- ⚠️ **scope to be confirmed**: the internal documentation does not list the permission name. The code uses `base:workflow:update`, so if you get `[230013] permission denied`, verify the actual scope

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — enable a workflow
- [lark-base-workflow-list](lark-base-workflow-list.md) — list all workflows
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
