# Workflow data structure reference

This document defines the complete data structure of a Workflow and applies to:
- **Query scenarios**: understanding the `steps` structure returned by `+workflow-get`
- **Create/update scenarios**: building the `--json` body of `+workflow-create` / `+workflow-update`
> 💡 **This document is a pure field reference**. For complete examples of **creating/updating** workflows, read [workflow-guide.md](lark-base-workflow-guide.md).
---
## 📖 Quick navigation

Jump to the section you need:

| Need | Section |
|------|------|
| Understand the basic Step structure | [WorkflowStep basic structure](#workflowstep-basic-structure) |
| Look up Trigger types and data fields | [Trigger data](#trigger-data-detailed-structure) |
| Look up Action types and data fields | [Action data](#action-data-detailed-structure) |
| Look up Branch/Loop structures | [Branch data](#branch-data-detailed-structure) / [System data](#system-data-detailed-structure) |
| Look up common types such as ValueInfo/Condition | [Common types](#common-types) |

---

## WorkflowStep basic structure

Every step (Trigger / Action / Branch / System) shares the following fields:

```json
{
  "id": "step_xxx",
  "type": "AddRecordTrigger",
  "title": "Watch new orders",
  "next": "step_yyy",
  "data": {}
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `id` | string | Yes | Unique step ID (user-defined; referenced by `next` and `children.links[].to`) |
| `type` | string | Yes | Step type; see the enum values below |
| `title` | string | No | Step title |
| `children` | StepChildren | No | Child relationship edges; carries all branches/loops |
| `next` | string | null | No | Linear successor node ID; `null` means the flow ends |
| `data` | object | Yes | Detailed step configuration; varies by `type`, see the sections below |

> **General principle**: connections go in `children`, extension identifiers in `meta`, input parameters in `data`.

---

## StepChildren and ChildLink

### StepChildren

```json
{
  "links": [ /* ChildLink[] */ ]
}
```

| Field | Type | Description |
|------|------|------|
| `links` | ChildLink[] | List of child relationship edges; an empty array `[]` when there are no children |

### ChildLink

Each relationship edge describes a directed connection from the current node to a target node:

```json
{ "kind": "if_true", "to": "step_4", "label": "branch_1", "desc": "Amount greater than 1000" }
```

| Field | Type | Required | Description |
|------|------|------|------|
| `kind` | string | Yes | Relationship type: `if_true` / `if_false` / `case` / `loop_start` / `slot` |
| `to` | string | Yes | Target node ID |
| `label` | string | No | Optional label (e.g. `branch_1`, `tool`, `llm`, `memory`) |
| `desc` | string | No | Optional semantic description (e.g. "Sales department", "Positive sentiment") |

Usage scenarios for `kind`:

| kind | Used by node | Description |
|------|---------|------|
| `if_true` | IfElseBranch | Jump when the condition is true |
| `if_false` | IfElseBranch | Jump when the condition is false |
| `case` | SwitchBranch / AIClassificationBranch | Multi-way branch; neutral labels such as `branch_1` are recommended for `label`, with the meaning written in `desc` |
| `loop_start` | Loop | Entry point of the loop body |
| `slot` | AIAgentAction | Attaches LLM / tool / memory child nodes; `label` is `llm` / `tool` / `memory` |

---

## StepType enum values

### Trigger types

| type | Description |
|------|------|
| `AddRecordTrigger` | Fires when a record is added |
| `SetRecordTrigger` | Fires when a record is modified |
| `ChangeRecordTrigger` | Fires when a record meets the conditions |
| `TimerTrigger` | Scheduled trigger |
| `ReminderTrigger` | Date reminder trigger |
| `LarkMessageTrigger` | Fires when a Lark message is received |

> **Do not set** `children` on any Trigger node; chain successors with `next`.

### Trigger selection guide

| Requirement | Trigger |
|---------|--------|
| When a record is added | `AddRecordTrigger` |
| When a field changes to a specific value (**modification only**) | `SetRecordTrigger` |
| Fire on **both additions and modifications** | `ChangeRecordTrigger` |
| Unsure which one to use | `ChangeRecordTrigger` |

> ⚠️ `SetRecordTrigger` watches modifications only; `ChangeRecordTrigger` watches both additions and modifications.

### Action types

| type | Description |
|------|------|
| `AddRecordAction` | Add a record |
| `SetRecordAction` | Update a record |
| `FindRecordAction` | Find records |
| `Delay` | Delay |
| `LarkMessageAction` | Send a Lark message |
| `GenerateAiTextAction` | Generate text with AI |

> **Do not set** `children` on any Action node; chain successors with `next`.

### Branch types

| type | Description |
|------|------|
| `IfElseBranch` | Conditional branch; `children.links` contains `if_true` and `if_false` |
| `SwitchBranch` | Multi-way branch; `children.links` contains multiple `case` edges |

### System types

| type | Description |
|------|------|
| `Loop` | Loop; `children.links` contains `loop_start` pointing to the loop body entry |

---

## Trigger data detailed structure


### AddRecordTrigger

```json
{
  "table_name": "Orders",
  "watched_field_name": "Status",
  "trigger_control_list": ["pasteUpdate", "automationBatchUpdate"],
  "condition_list": [] /* AndCondition array */ 
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Name of the table to watch |
| `watched_field_name` | Yes | Name of the field to watch |
| `trigger_control_list` | No | Trigger control. Allowed values: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` / `openAPIBatchUpdate` |
| `condition_list` | No | Array of filter conditions; each element is an AndCondition structure, and multiple AndConditions are combined with OR |

### ChangeRecordTrigger

```json
{
  "table_name": "Tasks",
  "trigger_control_list": [],
  "condition": null
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Name of the table to watch |
| `trigger_control_list` | No | Trigger control. Allowed values: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` |
| `condition_list` | No | Array of filter conditions; each element is an AndCondition structure, and multiple AndConditions are combined with OR |

### SetRecordTrigger

```json
{
  "table_name": "Orders",
  "record_watch_conjunction": "and",
  "record_watch_info": [ /* FieldCondition[] */ ],
  "field_watch_info": [
    { "field_name": "Status", "operator": "is", "value": [{ "value_type": "text", "value": "Shipped" }] }
  ],
  "trigger_control_list": [],
  "condition_list": null
}
```

| Field | Required | Description |
|------|----|------|
| `table_name` | Yes  | Name of the table to watch |
| `record_watch_conjunction` | No  | How record filters are combined: `and` / `or`, default `and` |
| `record_watch_info` | No  | Record-level filter conditions (matched against the value before modification); if empty, all records are watched |
| `field_watch_info` | Yes  | List of field-level watch conditions; at least one |
| `trigger_control_list` | No  | Trigger control. Allowed values: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` |
| `condition_list` | No  | Array of filter conditions; each element is an AndCondition structure, and multiple AndConditions are combined with OR |

`FieldWatchItem`：

| Field | Type | Description |
|------|------|------|
| `field_name` | string | Name of the field to watch |
| `operator` | string | Operator (fill in only when the field is explicitly required to meet a condition) |
| `value` | ValueInfo[] | Trigger value |

### TimerTrigger

```json
{
  "rule": "WEEKLY",
  "start_time": "2025-01-01 09:00",
  "sub_unit": [1, 3, 5],
  "is_never_end": true
}
```

| Field | Required | Description |
|------|------|------|
| `rule` | Yes | `NO_REPEAT` / `DAILY` / `WEEKLY` / `MONTHLY` / `YEARLY` / `WORKDAY` / `CUSTOM` |
| `start_time` | No | Start time, format `yyyy-MM-dd HH:mm` |
| `interval` | No | Custom interval [1,30] (CUSTOM only) |
| `unit` | No | Custom unit: `SECOND` / `MINUTE` / `HOUR` / `DAY` / `WEEK` / `MONTH` / `YEAR` |
| `sub_unit` | No | Sub-unit (for `WEEKLY`, an array of weekdays 0-6; for `MONTHLY`, an array of days of the month 1-31) |
| `end_time` | No | End time |
| `is_never_end` | No | Whether it never ends |

### ReminderTrigger

```json
{
  "table_name": "Projects",
  "field_name": "Due Date",
  "offset": 1,
  "unit": "DAY",
  "hour": 9,
  "minute": 0,
  "condition_list": null
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Table name |
| `field_name` | Yes | Date field name (must be of type DateTime / CreatedTime / Formula / Lookup) |
| `unit` | Yes | Offset unit: `MINUTE` / `HOUR` / `DAY` / `WEEK` / `MONTH` |
| `offset` | Yes | Offset to fire earlier or later (positive = earlier, negative = later; range depends on `unit`): `MINUTE` ∈ {0, 5, 15, 30, -5, -15, -30}; `HOUR` ∈ [-6, -1] ∪ [1, 6]; `DAY` ∈ [-7, 7]; `WEEK` ∈ [-7, -1] ∪ [1, 7]; `MONTH` ∈ [-7, -1] ∪ [1, 7] |
| `hour` | Yes | Trigger hour (0-23), default 9 |
| `minute` | Yes | Trigger minute (0-59), default 0 |
| `condition_list` | No | Array of filter conditions; each element is an AndCondition structure, and multiple AndConditions are combined with OR  | 


### LarkMessageTrigger

```json
{
  "receive_scene": "group",
  "receiver": [{ "value_type": "group", "value": {"id": "oc_xxxx", "name": "Test group"} }],
  "scope": "all",
  "filter": {
    "conjunction": "and",
    "content_contains": ["keyword"],
    "sender_contains": [{ "value_type": "user", "value": {"id": "ou_xxxx", "name": ""} }],
    "is_new_message": true,
    "is_message_contain_attachment": false
  }
}
```

| Field | Required | Description|
|------|------|---|
| `receive_scene` | Yes | Receive scenario: `group` (group chat) / `chat` (one-on-one chat)|
| `receiver` | Yes | Trigger source; supports `user` / `group` / `ref`. In a one-on-one chat it means "users who can chat one-on-one with the bot"; in a group chat it means "the groups that receive the messages"|
| `scope` | Yes | Trigger scope: `at` (@mentions) / `all` (all messages). Effective only in group chats; do not specify this parameter for one-on-one chats|
| `filter` | Yes | MessageFilter message filter conditions|

`MessageFilter`：

| Field | Type | Description |
|------|------|----|
| `conjunction` | string | `and` all conditions must be met / `or` any one condition|
| `content_contains` | string[] | List of keywords|
| `sender_contains` | ValueInfo[] | Sender filter (effective only for group chats with a group source; do not specify this parameter for one-on-one chats)|
| `is_new_message` | boolean | New topic messages only (effective only in group chats; do not specify this parameter for one-on-one chats)|
| `is_message_contain_attachment` | boolean | Whether to trigger only on messages with attachments|

## Action data detailed structure

### AddRecordAction

```json
{
  "table_name": "Orders",
  "field_values": [
    { "field_name": "Customer Name", "value": [{ "value_type": "text", "value": "Alice" }] },
    { "field_name": "Amount", "value": [{ "value_type": "number", "value": 100 }] },
    { "field_name": "Creator", "value": [{ "value_type": "ref", "value": "$.trigger_1.fieldIdxxx" }] }
  ]
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Target table name |
| `field_values` | Yes | RecordFieldValue[] |

### SetRecordAction

```json
{
  "table_name": "Orders",
  "max_set_record_num": 10,
  "field_values": [
    { "field_name": "Status", "value": [{ "value_type": "option", "value": { "id": "opt1", "name": "Done" } }] }
  ],
  "filter_info": { /* RecordFilterInfo */ },
  "ref_info": { "step_id": "step_trigger" }
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Target table name |
| `max_set_record_num` | No | Maximum number of records to update; default 100, range 1-15000 |
| `field_values` | Yes | RecordFieldValue[] |
| `filter_info` | No* | RecordFilterInfo filter conditions (mutually exclusive with `ref_info`) |
| `ref_info` | No* | RefInfo referencing records from a previous step (mutually exclusive with `filter_info`) |

### FindRecordAction

```json
{
  "table_name": "Customers",
  "field_names": ["Customer Name", "Contact", "Level"],
  "should_proceed_when_no_results": true,
  "filter_info": { /* RecordFilterInfo */ }
}
```

| Field | Required | Description |
|------|------|------|
| `table_name` | Yes | Target table name |
| `field_names` | Yes | List of field names to retrieve; at least one |
| `should_proceed_when_no_results` | No | Whether to continue with subsequent steps when there are no results; default `true` |
| `filter_info` | No* | RecordFilterInfo (mutually exclusive with `ref_info`) |
| `ref_info` | No* | RefInfo (mutually exclusive with `filter_info`) |

### Delay

```json
{ "duration": 30 }
```

| Field | Required | Description |
|------|------|------|
| `duration` | Yes | Delay duration (minutes), range [1, 120] |

### LarkMessageAction

```json
{
  "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx"} }],
  "send_to_everyone": false,
  "title": [{ "value_type": "text", "value": "New order alert" }],
  "content": [
    { "value_type": "text", "value": "Customer " },
    { "value_type": "ref", "value": "$.trigger_1.fldCustomerName" },
    { "value_type": "text", "value": " created a new order" }
  ],
  "btn_list": [
    { "text": "View details", "btn_action": "openLink", "link": [{ "value_type": "text", "value": "https://example.com" }] }
  ]
}
```

| Field | Required | Description |
|------|------|------|
| `receiver` | Yes | ValueInfo[] |
| `send_to_everyone` | Yes | Whether to send to everyone |
| `title` | No | TextRefItem[] message title |
| `content` | Yes | TextRefItem[] message content |
| `btn_list` | Yes | List of buttons; an empty array when none are needed |

`ButtonConfig`：

| Field | Type | Description |
|------|------|------|
| `text` | string | Button text |
| `btn_action` | string | `addRecord` / `setRecord` / `openLink` |
| `link` | ValueInfo[] | Link to open (used with `openLink`) |
| `table_name` | string | Name of the table to operate on (used with `addRecord`) |
| `record_values` | RecordFieldValue[] | Record value assignments (used with `addRecord` / `setRecord`) |

### GenerateAiTextAction

```json
{
  "prompt": [
    { "value_type": "text", "value": "Please summarize the following: " },
    { "value_type": "ref", "value": "$.step_1.fieldxxx" }
  ]
}
```

| Field | Required | Description |
|------|------|------|
| `prompt` | Yes | TextRefItem[] prompt; supports `text` / `ref` |


## Branch data detailed structure

### IfElseBranch

`children.links` contains two edges, `if_true` and `if_false`, and `next` points to the successor node after the two branches merge.

**For complex multi-way branching (number of branches >= 3), you must use SwitchBranch, not nested IfElseBranch**

```json
{
  "condition": {
    "conjunction": "or",
    "conditions": [
      {
        "conjunction": "and",
        "conditions": [
          {
            "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
            "operator": "isGreater",
            "right_value": [{ "value_type": "number", "value": 1000 }]
          }
        ]
      }
    ]
  }
}
```

| Field | Required | Description |
|------|------|------|
| `condition` | Yes | OrGroup condition, structured as `(A and B) or (C and D)` |

### SwitchBranch

`children.links` contains multiple `case` edges (`branch_1`, `branch_2` are recommended for `label`; write the meaning in `desc`).

```json
{
  "mode": "exclusive",
  "no_match_action": "classifyToOther",
  "child_branch_list": [
    {
      "name": "High priority",
      "condition": {
        "conjunction": "or",
        "conditions": [
          {
            "conjunction": "and",
            "conditions": [
              {
                "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
                "operator": "is",
                "right_value": [{ "value_type": "text", "value": "P0" }]
              }
            ]
          }
        ]
      }
    }
  ]
}
```

| Field | Required | Description |
|------|------|------|
| `mode` | No | Branch mode. `exclusive`: exclusive mode, runs only one child branch that meets its condition; `parallel`: parallel mode, runs all child branches that meet their conditions. Default `exclusive` |
| `no_match_action` | No | Used when `mode=exclusive`; how to handle no match. `classifyToOther`: route to the other branch; `fail`: stop with an error. Default `classifyToOther` |
| `fail_mode` | No | Used when `mode=parallel`; strategy when some branches fail. `partialSuccess`: continue on partial success; `fail`: stop if any one fails. Default `partialSuccess` |
| `match_mode` | No | Used when `mode=parallel`; strategy when no branch meets its condition. `noneMatchSkip`: skip and continue; `noneMatchFail`: stop with an error. Default `noneMatchSkip` |
| `child_branch_list` | Yes | BranchItem[], 1-10 conditional branches |

`BranchItem`：

| Field | Type | Description |
|------|------|------|
| `name` | string | Branch name |
| `condition` | OrGroup | Branch condition |


## System data detailed structure

### Loop

`children.links` contains a `loop_start` edge pointing to the loop body entry, and `next` points to the successor node after the loop ends.

```json
{
  "loop_mode": "continue",
  "max_loop_times": 100,
  "data": [{ "value_type": "ref", "value": "$.find_record_stepIdxxx.fieldRecords" }]
}
```

| Field | Required | Description |
|------|------|------|
| `data` | Yes | ValueInfo[] (only the `ref` type is supported); the loop data source, only one may be given |
| `loop_mode` | No | Whether to continue when a single iteration fails: `end` (stop) / `continue` (continue) |
| `max_loop_times` | No | Maximum number of loop iterations |

---


## Common types

### ValueInfo

The base type of all values, distinguished by `value_type`:

| value_type | value type | Description | Example |
|------------|-----------|------|------|
| `text` | string | Text | `"Alice"` |
| `number` | number | Number | `100` |
| `boolean` | boolean | Boolean value | `true` |
| `date` | string | Date; either a specific time string or a relative time value | `"2025/01/01"`, `"2025/01/01 11:00"`, `"now"`, `"now 11:00"`, `"today"`, `"today 11:00"`, `"yesterday"`, `"yesterday 11:00"`, `"lastWeek"`, `"currentMonth"`, `"lastMonth"`, `"theLastWeek"`, `"theNextWeek"`, `"theLastMonth"`, `"theNextMonth"` |
| `option` | `{ id, name }` | Option | `{ "id": "opt1", "name": "Done" }` |
| `link` | `{ text, link }` | Link (with text and URL); the text and URL may use the ValueInfo text/ref types | `{ "text": [{ "value_type": "text", "value": "View details" }], "link": [{ "value_type": "text", "value": "https://example.com" }] }`, `{ "text": [{ "value_type": "text", "value": "View details" }], "link": [{ "value_type": "ref", "value": "$.step_1.fldXXX" }] }` |
| `user` | `{ id, name }` | User OpenID and name | `{ "id": "ou_xxxx", "name": "Alice" }` |
| `group` | `{ id, name }` | Group Chat ID and name | `{ "id": "oc_xxx", "name": "Test group" }` |
| `ref` | `string` | Path referencing the output of a previous node | See the ref reference variables section |

> ⚠️ **In every value that involves a user, the id is always the OpenID (`ou_xxxx` format)**; the CLI layer performs the conversion
> ⚠️ **In every value that involves a group, the id is always the ChatID (`oc_xxxx` format)**; the CLI layer performs the conversion

### ref reference variables in detail

The `ref` type is the core mechanism for passing data between nodes in a workflow. When `value_type` is `ref`, `value` points to an output variable of a previous node. This section describes in detail the output variables each node exposes for reference.

#### Reference path format

```
$.{stepId}
$.{stepId}.{pathId}
$.{stepId}.{pathId}.{childPathId}
$.{stepId}.{pathId}.{childPathId}.{grandChildPathId}
```

- `{stepId}`: the `id` of the previous node (i.e. the `id` field of the WorkflowStep)
- `{pathId}`: path identifier of the node output
- Multi-level drill-down is supported, e.g. referencing a field property: `$.step_1.fldXXX.name`

---

#### Trigger node outputs

##### Record triggers (AddRecordTrigger / ChangeRecordTrigger / SetRecordTrigger / ReminderTrigger)

These 4 triggers have exactly the same output structure:

| pathId | Description | Reference example |
|--------|------|----------|
| `{fieldId}` | Field id, generated from all fields of the configured table or from specified field ids; field properties can be drilled into | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | Field id property | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | Field name property | `$.{stepId}.{fieldId}.fieldName}` |
| `startTime` | Trigger timestamp | `$.{stepId}.startTime` |
| `recordId` | Record ID | `$.{stepId}.recordId` |
| `recordLink` | Record link | `$.{stepId}.recordLink` |
| `recordCreatedUser` | Record creator | `$.{stepId}.recordCreatedUser` |
| `recordCreatedTime` | Record creation time | `$.{stepId}.recordCreatedTime` |
| `recordModifiedUser` | Last modifier | `$.{stepId}.recordModifiedUser` |
| `recordModifiedTime` | Last modification time | `$.{stepId}.recordModifiedTime` |

**Dynamic field output rules**:

- All fields of the table configured on the trigger are read
- Each field produces one output: `pathId` = fieldId
- If the field is a link field, its children are all fields of the linked table (one level of drill-down only, no recursion)
- Each field can be drilled into for specific field properties (see "Field property drill-down")

**children of recordLink**: if a table is configured, the list of all views of that table, each view being `{ pathId: viewId, pathName: viewName, pathType: 'string' }`. Reference example: `$.{stepId}.recordLink.{viewId}`.

##### TimerTrigger (scheduled trigger)

| pathId | Description | Reference example |
|--------|------|----------|
| `scheduleTime` | Scheduled trigger time | `$.{stepId}.scheduleTime` |

##### LarkMessageTrigger (Lark message trigger)

| pathId | Description | Reference example |
|--------|------|----------|
| `Sender` | Message sender | `$.{stepId}.Sender` |
| `AtUser` | Users @mentioned in the message | `$.{stepId}.AtUser` |
| `SenderGroup` | Group the message is in (group chat only) | `$.{stepId}.SenderGroup` |
| `MessageSendTime` | Message send time | `$.{stepId}.MessageSendTime` |
| `MessageContent` | Message body | `$.{stepId}.MessageContent` |
| `MessageType` | Message type identifier | `$.{stepId}.MessageType` |
| `MessageID` | Unique message identifier | `$.{stepId}.MessageID` |
| `MessageLink` | Message link (group chat only) | `$.{stepId}.MessageLink` |
| `ParentID` | ID of the message being replied to | `$.{stepId}.ParentID` |
| `ThreadID` | ID of the topic message it belongs to | `$.{stepId}.ThreadID` |
| `Attachments` | Attachments in the message | `$.{stepId}.Attachments` |

Condition restrictions:

- In a one-on-one chat (`receive_scene = "Chat"`), `SenderGroup` and `MessageLink` are unavailable

---

#### Action node outputs

##### FindRecordAction (find records)

| pathId | Description | Reference example|
|--------|------|-------|
| `fieldRecords` | References to all records found (can be used for Loop iteration) | `$.{stepId}.fieldRecords`|
| `firstfieldsRecord` | First matching record | `$.{stepId}.firstfieldsRecord`|
| `firstfieldsRecord.{fieldId}` | Field value of the first record; field properties can be drilled into | `$.{stepId}.firstfieldsRecord.{fieldId}`|
| `firstfieldsRecord.recordId` | Array of record IDs | `$.{stepId}.firstfieldsRecord.recordId`|
| `fields` | Values of a given column across all records found | Referencing not supported|
| `fields.{fieldId}` | Field selected by the user | `$.{stepId}.fields.{fieldId}`|
| `fields.{fieldId}.fieldId` | Array of field ids selected by the user | `$.{stepId}.fields.{fieldId}.fieldId`|
| `fields.{fieldId}.fieldName` | Array of field names selected by the user | `$.{stepId}.fields.{fieldId}.fieldName`|
| `fields.recordId` | Array of record IDs | `$.{stepId}.fields.recordId`|
| `recordNum` | Total number of records found | `$.{stepId}.recordNum`|

##### AddRecordAction (add record)

| pathId | Description | Reference example |
|--------|------|----------|
| `{fieldId}` | Field value configured by the user; field properties can be drilled into | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | Field id configured by the user | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | Field name configured by the user | `$.{stepId}.{fieldId}.fieldName}` |
| `recordId` | ID of the added record | `$.{stepId}.recordId` |
| `recordLink` | URL of the added record | `$.{stepId}.recordLink` |

##### SetRecordAction (update record)

| pathId | Description | Reference example |
|--------|------|----------|
| `{fieldId}` | Field value configured by the user; field properties can be drilled into | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | Field id configured by the user | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | Field name configured by the user | `$.{stepId}.{fieldId}.fieldName}` |
| `recordId` | Array of record IDs (because multiple records may be updated) | `$.{stepId}.recordId` |

##### GenerateAiTextAction (generate text with AI)

| pathId | Description | Reference example |
|--------|------|----------|
| (entire output) | Text generated by AI (drill-down not supported; only `$.{stepId}` can be referenced) | `$.{stepId}` |

##### Action nodes without output

The following nodes produce no referenceable output data:

- **Delay** (delayed wait)
- **LarkMessageAction** (send a Lark message)

---

#### Branch node outputs

None of the following branch nodes produce referenceable output data:

- **IfElseBranch** (conditional branch)
- **SwitchBranch** (multi-condition branch)

---

#### System node outputs

##### Loop

| pathId | Description | Reference example |
|--------|------|----------|
| `item` | Current loop element | `$.{stepId}.item` |
| `index` | Loop index starting from 0 | `$.{stepId}.index` |

**Type inference rules for `item`** (determined by the loop data source):

**Scenario 1: iterating over a record set** — when the data source is of type `record` (e.g. `fieldRecords` from FindRecordAction), `item` is of type `record` and specific fields can be selected further down:

| Description | Reference example |
|------|----------|
| Record currently being iterated (record) | `$.{loopStepId}.item` |
| A specific field of the record | `$.{loopStepId}.item.{fieldId}` |
| Index starting from 0 (number) | `$.{loopStepId}.index` |

**Scenario 2: iterating over a field** — when the data source is a multi-value field, such as an attachment field or a person field, `item` inherits that field's type and field properties can be drilled into further:

| Description | Reference example |
|------|----------|
| Element currently being iterated (inherits the data source field type, e.g. a person field) | `$.{loopStepId}.item` |
| User name | `$.{loopStepId}.item.name` |
| Index starting from 0 (number) | `$.{loopStepId}.index` |

---

#### Field property drill-down

Every field variable can be drilled into further to select properties of the field. All fields support at least the two basic properties `fieldId` and `fieldName`; some also support additional properties:

| Field type | Property name | Property pathId | Property pathType | Description |
|----------|---------|-------------|--------------|------|
| **All fields (basic)** | Field ID | `fieldId` | `string` | Unique identifier of the field |
| | Field name | `fieldName` | `string` | Display name of the field |
| **Person fields** (User / CreatedUser / ModifiedUser) | Name | `name` | `string` | User name |
| **Date fields** (DateTime / CreatedTime / ModifiedTime) | Timestamp | `timestamp` | `number` | Timestamp value |
| **Attachment field** (Attachment) | File name | `fileName` | `string` | Attachment file name |
| | File type | `fileType` | `string` | MIME type |
| | File size | `size` | `number` | File size in bytes |
| | File Token | `fileToken` | `string` | Attachment token |
| **Hyperlink field** (URL) | Text | `text` | `string` | Text part of the link |
| | Link | `link` | `string` | URL part of the link |
| **Auto number field** (AutoNumber) | Sequence | `sequence` | `number` | Purely numeric sequence of the number |
| **Link fields** (SingleLink / DuplexLink) | Field drill-down | `{fieldId}` | - | Can drill into fields of the linked table |

> Other field types (such as text, number, checkbox, single/multi select, phone, location, progress, formula, lookup) support only the two basic properties `fieldId` and `fieldName`.

Drill-down reference examples:

```
$.{stepId}.{fieldId}              → the field value itself
$.{stepId}.{fieldId}.fieldId      → field ID (string)
$.{stepId}.{fieldId}.fieldName    → field name (string)
$.{stepId}.{fieldId}.name         → list of person names (array<string>, person fields only)
$.{stepId}.{fieldId}.unionId      → list of person unionIds (array<string>, person fields only)
$.{stepId}.{fieldId}.timestamp    → timestamps (array<number>, date fields only)
$.{stepId}.{fieldId}.fileName     → list of file names (array<string>, attachment fields only)
$.{stepId}.{fieldId}.fileToken    → list of file Tokens (array<string>, attachment fields only)
```

---

#### Overview of node output capabilities

| Node | Type | Has output | Output characteristics |
|------|------|--------|---------|
| AddRecordTrigger | Trigger | ✅ | Dynamic (table fields + record properties) |
| ChangeRecordTrigger | Trigger | ✅ | Dynamic (table fields + record properties) |
| SetRecordTrigger | Trigger | ✅ | Dynamic (table fields + record properties) |
| ReminderTrigger | Trigger | ✅ | Dynamic (table fields + record properties) |
| TimerTrigger | Trigger | ✅ | Static (scheduleTime only) |
| LarkMessageTrigger | Trigger | ✅ | Static (list of message properties) |
| FindRecordAction | Action | ✅ | Dynamic (fields selected by the user) |
| AddRecordAction | Action | ✅ | Dynamic (fields configured by the user) |
| SetRecordAction | Action | ✅ | Dynamic (fields configured by the user) |
| GenerateAiTextAction | Action | ✅ | Static (single string) |
| Delay | Action | ❌ | No output |
| LarkMessageAction | Action | ❌ | No output |
| IfElseBranch | Branch | ❌ | No output |
| SwitchBranch | Branch | ❌ | No output |
| Loop | System | ✅ | Dynamic (depends on the data source) |

---

### TextRefItem

Mixed text and references, used for dynamic concatenation such as message content:

```json
[
  { "value_type": "text", "value": "Customer " },
  { "value_type": "ref", "value": "$.step_1.fieldxxx" },
  { "value_type": "text", "value": " created a new order" }
]
```

### RecordFieldValue

```json
{ "field_name": "Customer Name", "value": [{ "value_type": "text", "value": "Alice" }] }
```

### AndCondition (Trigger filter condition)

```json
{
  "conjunction": "and",
  "conditions": [
    { "field_name": "Status", "operator": "is", "value": [{ "value_type": "text", "value": "In progress" }] }
  ]
}
```

### OrGroup (Branch condition)

```json
{
  "conjunction": "or",
  "conditions": [
    {
      "conjunction": "and",
      "conditions": [
        {
          "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
          "operator": "isGreater",
          "right_value": [{ "value_type": "number", "value": 1000 }]
        }
      ]
    }
  ]
}
```

**Allowed operator values:** `is` / `isNot` / `containsAny` / `doesNotContainAny` / /`containsAll`/ `isEmpty` / `isNotEmpty` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual`

### RecordFilterInfo
** Because conjunction only supports and, to express "field X equals A or B" you can use containsAny
```json
{
  "conjunction": "and",
  "conditions": [
    { "field_name": "Status", "operator": "is", "value": [{ "value_type": "text", "value": "In progress" }] }
  ]
}
```

### Matching multiple values on Select / MultiSelect fields

| Operation | operator | Correct form |
|------|---------|---------|
| Equals a single value | `is` | `[{"value_type": "option", "value": {"name": "L2"}}]` |
| Match multiple values (L2 or L3) | `containsAny` | `[{"value_type": "option", "value": {"name": "L2"}}, {"value_type": "option", "value": {"name": "L3"}}]` |

> ⚠️ Do not use multiple `is` conditions (they are treated as OR and cannot express AND). The `containsAny` operator is recommended for matching multiple values.

> ⚠️ **Select field conditions**: `value_type` must be `option`, and the `value` object may pass only `name` (e.g. `{"name": "L2"}`); no option ID is needed.

### RefInfo

```json
{ "step_id": "step_trigger" }
```

---

## Complete example: conditional branch + send message

```json
{
  "title": "Automatic new order notification",
  "steps": [
    {
      "id": "step_1",
      "type": "AddRecordTrigger",
      "title": "Trigger when a record is added to Orders",
      "next": "step_2",
      "data": {
        "table_name": "Orders",
        "watched_field_name": "Order number"
      }
    },
    {
      "id": "step_2",
      "type": "IfElseBranch",
      "title": "Check whether the order amount is greater than 1000",
      "children": {
        "links": [
          { "kind": "if_true", "to": "step_3" },
          { "kind": "if_false", "to": "step_4" }
        ]
      },
      "next": "step_5",
      "data": {
        "condition": {
          "conjunction": "or",
          "conditions": [{
            "conjunction": "and",
            "conditions": [{
              "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
              "operator": "isGreater",
              "right_value": [{ "value_type": "number", "value": 1000 }]
            }]
          }]
        }
      }
    },
    {
      "id": "step_3",
      "type": "LarkMessageAction",
      "title": "Notify manager to approve large order",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_1.fieldxxx" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "Large order alert" }],
        "content": [
          { "value_type": "text", "value": "New order amount: " },
          { "value_type": "ref", "value": "$.step_1.fieldxxx" },
          { "value_type": "text", "value": " yuan. Please approve it promptly." }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_4",
      "type": "SetRecordAction",
      "title": "Automatically mark small orders as approved",
      "next": null,
      "data": {
        "table_name": "Orders",
        "ref_info": { "step_id": "step_1" },
        "field_values": [
          { "field_name": "Approval Status", "value": [{ "value_type": "text", "value": "Approved" }] }
        ]
      }
    },
    {
      "id": "step_5",
      "type": "GenerateAiTextAction",
      "title": "AI generates the daily order processing report",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "Based on the following order information, write a brief daily processing report: " },
          { "value_type": "ref", "value": "$.step_1.fieldxxx" }
        ]
      }
    }
  ]
}
```

---

## See also

- [lark-base-workflow-create](lark-base-workflow-create.md) — command to create a workflow
- [lark-base-workflow-update](lark-base-workflow-update.md) — command to update a workflow
- [lark-base-workflow-list](lark-base-workflow-list.md) — command to list workflows
