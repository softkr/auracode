# Workflow construction guide

This document provides complete Workflow construction examples, common patterns and a guide to avoiding errors.

> **Companion documents**:
> - Workflow data structure reference: [lark-base-workflow-schema.md](lark-base-workflow-schema.md)
> - Create command: [lark-base-workflow-create.md](lark-base-workflow-create.md)
> - Update command: [lark-base-workflow-update.md](lark-base-workflow-update.md)

---

## Quick start

### The simplest Workflow

Send a message notification when a record is added:

```json
{
  "client_token": "1704067200",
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
        "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx", "name": "Alice"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "New order alert" }],
        "content": [
          { "value_type": "text", "value": "A new order has been received" }
        ],
        "btn_list": []
      }
    }
  ]
}
```

---

## Scenario quick reference

| Scenario | Step combination | Example |
|------|---------|------|
| Record-added trigger + notification | AddRecordTrigger → LarkMessageAction | [below](#example-1-record-added-trigger--send-message) |
| Schedule + loop | TimerTrigger → FindRecordAction → Loop → LarkMessageAction | [below](#example-2-scheduled-trigger--find-records--loop-through--send-message) |
| Condition check | ... → IfElseBranch → branch handling | [below](#example-3-conditional-branch-ifelsebranch) |
| Multi-way classification | ... → SwitchBranch → multi-branch handling | [below](#example-4-multi-way-branch-switchbranch) |
| Complex combination | schedule + find + loop + branch + message | [below](#example-5-combined-scenario-schedule--find--loop--branch--message) |

---

## Complete examples

### Example 1: Record added trigger + send message

**Scenario**: when a record is added to the Orders table, send a Lark message to notify the owner.

```json
{
  "client_token": "1704067201",
  "title": "Automatic new order notification",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "Trigger when an order is added",
      "next": "step_notify",
      "data": {
        "table_name": "Orders",
        "watched_field_name": "Order number",
        "condition_list": null
      }
    },
    {
      "id": "step_notify",
      "type": "LarkMessageAction",
      "title": "Send order notification",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_trigger.fldManager" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "New order alert" }],
        "content": [
          { "value_type": "text", "value": "Customer " },
          { "value_type": "ref", "value": "$.step_trigger.fldCustomer" },
          { "value_type": "text", "value": " created a new order. Amount: ¥" },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" }
        ],
        "btn_list": [
          {
            "text": "View order",
            "btn_action": "openLink",
            "link": [{ "value_type": "ref", "value": "$.step_trigger.recordLink" }]
          }
        ]
      }
    }
  ]
}
```

**Key points**:
- `AddRecordTrigger` watches the `watched_field_name` field of the `table_name` table
- Use `ref` to reference field values output by the trigger (note that it is the fieldId, not the field name)
- `recordLink` is a built-in output of the trigger and means the record link

---

### Example 2: Scheduled trigger + find records + loop through + send message

**Scenario**: every day at 9 a.m., find all pending orders and send a reminder to each customer.

```json
{
  "client_token": "1704067202",
  "title": "Daily pending order reminder",
  "steps": [
    {
      "id": "step_timer",
      "type": "TimerTrigger",
      "title": "Trigger every day at 9 a.m.",
      "next": "step_find_orders",
      "data": {
        "rule": "DAILY",
        "start_time": "2025-01-01 09:00",
        "is_never_end": true
      }
    },
    {
      "id": "step_find_orders",
      "type": "FindRecordAction",
      "title": "Find all pending orders",
      "next": "step_loop_customers",
      "data": {
        "table_name": "Orders",
        "field_names": ["Customer name", "Order amount", "Customer contact"],
        "should_proceed_when_no_results": false,
        "filter_info": {
          "conjunction": "and",
          "conditions": [
            {
              "field_name": "Status",
              "operator": "is",
              "value": [{ "value_type": "option", "value": { "name": "Pending" } }]
            }
          ]
        }
      }
    },
    {
      "id": "step_loop_customers",
      "type": "Loop",
      "title": "Loop over each order",
      "children": {
        "links": [
          { "kind": "loop_start", "to": "step_send_reminder" }
        ]
      },
      "next": null,
      "data": {
        "loop_mode": "continue",
        "max_loop_times": 100,
        "data": [{
          "value_type": "ref",
          "value": "$.step_find_orders.fieldRecords"
        }]
      }
    },
    {
      "id": "step_send_reminder",
      "type": "LarkMessageAction",
      "title": "Send follow-up message",
      "next": null,
      "data": {
        "receiver": [{
          "value_type": "ref",
          "value": "$.step_loop_customers.item.fldContact"
        }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "Order processing reminder" }],
        "content": [
          { "value_type": "text", "value": "Hello, your order " },
          { "value_type": "ref", "value": "$.step_loop_customers.item.fldName" },
          { "value_type": "text", "value": " amount ¥" },
          { "value_type": "ref", "value": "$.step_loop_customers.item.fldAmount" },
          { "value_type": "text", "value": " is being processed." }
        ],
        "btn_list": []
      }
    }
  ]
}
```

**Key points**:
- `Loop.data` MUST be given a data source of type `ref` (usually `fieldRecords` of FindRecordAction)
- `Loop.children.links` MUST contain a `kind: "loop_start"` link pointing to the loop body
- Inside the loop body, reference the fields of the current record with `$.{loopStepId}.item.{fieldId}`
- Get the current index with `$.{loopStepId}.index` (starting from 0)

---

### Example 3: Conditional branch (IfElseBranch)

**Scenario**: decide by order amount: large orders notify the manager for approval, small orders pass automatically.

```json
{
  "client_token": "1704067203",
  "title": "Automatic order amount check",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "Trigger when an order is added",
      "next": "step_check_amount",
      "data": {
        "table_name": "Orders",
        "watched_field_name": "Order amount"
      }
    },
    {
      "id": "step_check_amount",
      "type": "IfElseBranch",
      "title": "Check whether it is a large order",
      "children": {
        "links": [
          { "kind": "if_true", "to": "step_notify_manager", "label": "high", "desc": "Amount>=10000" },
          { "kind": "if_false", "to": "step_auto_approve", "label": "normal", "desc": "Amount<10000" }
        ]
      },
      "next": "step_log",
      "data": {
        "condition": {
          "conjunction": "or",
          "conditions": [
            {
              "conjunction": "and",
              "conditions": [
                {
                  "left_value": { "value_type": "ref", "value": "$.step_trigger.fldAmount" },
                  "operator": "isGreaterEqual",
                  "right_value": [{ "value_type": "number", "value": 10000 }]
                }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "step_notify_manager",
      "type": "LarkMessageAction",
      "title": "Notify manager to approve large order",
      "next": "step_log",
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_manager", "name": "Manager"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "Large order awaiting approval" }],
        "content": [
          { "value_type": "text", "value": "A large order of ¥" },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" },
          { "value_type": "text", "value": " needs your approval" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_auto_approve",
      "type": "SetRecordAction",
      "title": "Automatically mark small orders as reviewed",
      "next": "step_log",
      "data": {
        "table_name": "Orders",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          {
            "field_name": "Approval status",
            "value": [{ "value_type": "option", "value": { "name": "Auto-reviewed" } }]
          }
        ]
      }
    },
    {
      "id": "step_log",
      "type": "GenerateAiTextAction",
      "title": "Generate order processing log",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "Please generate an order processing log. Amount: " },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" }
        ]
      }
    }
  ]
}
```

**Key points**:
- `IfElseBranch.children.links` MUST contain both the `if_true` and `if_false` branches
- `next` points to the step after the two branches merge (optional; if null, the branches end)
- `condition` uses the OrGroup structure and supports compound conditions of the form `(A and B) or (C and D)`
- Inside a branch, you can use `ref_info` to reference the trigger record and `filter_info` to filter records in batch

---

### Example 4: Multi-way branch (SwitchBranch)

**Scenario**: run different processing flows by order priority (P0/P1/P2).

```json
{
  "client_token": "1704067204",
  "title": "Process orders by priority",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "Trigger when an order is added",
      "next": "step_classify",
      "data": {
        "table_name": "Orders",
        "watched_field_name": "Priority"
      }
    },
    {
      "id": "step_classify",
      "type": "SwitchBranch",
      "title": "Classify by priority",
      "children": {
        "links": [
          { "kind": "case", "to": "step_p0_handler", "label": "p0", "desc": "P0-Urgent" },
          { "kind": "case", "to": "step_p1_handler", "label": "p1", "desc": "P1-High" },
          { "kind": "case", "to": "step_p2_handler", "label": "p2", "desc": "P2-Normal" },
          { "kind": "case", "to": "step_other_handler", "label": "other", "desc": "Other" }
        ]
      },
      "next": null,
      "data": {
        "mode": "exclusive",
        "no_match_action": "classifyToOther",
        "child_branch_list": [
          {
            "name": "P0-Urgent",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P0" } }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "P1-High",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P1" } }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "P2-Normal",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P2" } }]
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    },
    {
      "id": "step_p0_handler",
      "type": "LarkMessageAction",
      "title": "P0 urgent handling",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_director", "name": "Director"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "🚨 P0 urgent order" }],
        "content": [{ "value_type": "text", "value": "There is a new P0 urgent order that must be handled immediately" }],
        "btn_list": []
      }
    },
    {
      "id": "step_p1_handler",
      "type": "SetRecordAction",
      "title": "Mark as high priority",
      "next": null,
      "data": {
        "table_name": "Orders",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          { "field_name": "Processing status", "value": [{ "value_type": "text", "value": "High priority pending" }] }
        ]
      }
    },
    {
      "id": "step_p2_handler",
      "type": "Delay",
      "title": "Delayed processing of normal orders",
      "next": null,
      "data": { "duration": 60 }
    },
    {
      "id": "step_other_handler",
      "type": "SetRecordAction",
      "title": "Mark other orders",
      "next": null,
      "data": {
        "table_name": "Orders",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          { "field_name": "Processing status", "value": [{ "value_type": "text", "value": "Awaiting classification" }] }
        ]
      }
    }
  ]
}
```

**Key points**:
- `SwitchBranch` suits branching with 3 or more paths (with fewer than 3, `IfElseBranch` is more concise)
- In `children.links`, the `label` of `kind: "case"` corresponds to a condition in `child_branch_list`
- `mode: "exclusive"` means exclusive execution (stops after running the first matching branch)
- `no_match_action: "classifyToOther"` means that when nothing matches, the last `case` (the fallback branch) is taken

---

### Example 5: Combined scenario (schedule + find + loop + branch + message)

**Scenario**: every day at 9 a.m., find the orders of yesterday, grade them by amount, and send different notifications to sales staff of different levels.

```json
{
  "client_token": "1704067205",
  "title": "Daily order notification by tier",
  "steps": [
    {
      "id": "step_timer",
      "type": "TimerTrigger",
      "title": "Trigger every day at 9 a.m.",
      "next": "step_find_orders",
      "data": {
        "rule": "DAILY",
        "start_time": "2025-01-01 09:00",
        "is_never_end": true
      }
    },
    {
      "id": "step_find_orders",
      "type": "FindRecordAction",
      "title": "Find all orders from yesterday",
      "next": "step_loop",
      "data": {
        "table_name": "Orders",
        "field_names": ["Order number", "Customer name", "Amount", "Sales owner"],
        "should_proceed_when_no_results": false,
        "filter_info": {
          "conjunction": "and",
          "conditions": [
            { "field_name": "Created time", "operator": "isGreaterEqual", "value": [{ "value_type": "date", "value": "yesterday" }] }
          ]
        }
      }
    },
    {
      "id": "step_loop",
      "type": "Loop",
      "title": "Loop over each order",
      "children": {
        "links": [
          { "kind": "loop_start", "to": "step_classify" }
        ]
      },
      "next": "step_summary",
      "data": {
        "loop_mode": "continue",
        "max_loop_times": 500,
        "data": [{ "value_type": "ref", "value": "$.step_find_orders.fieldRecords" }]
      }
    },
    {
      "id": "step_classify",
      "type": "SwitchBranch",
      "title": "Classify by amount",
      "children": {
        "links": [
          { "kind": "case", "to": "step_vip_notify", "label": "vip", "desc": "VIP >= 100000" },
          { "kind": "case", "to": "step_normal_notify", "label": "normal", "desc": "Normal < 100000" }
        ]
      },
      "next": null,
      "data": {
        "mode": "exclusive",
        "no_match_action": "fail",
        "child_branch_list": [
          {
            "name": "VIP order",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
                      "operator": "isGreaterEqual",
                      "right_value": [{ "value_type": "number", "value": 100000 }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "Normal order",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
                      "operator": "isLess",
                      "right_value": [{ "value_type": "number", "value": 100000 }]
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    },
    {
      "id": "step_vip_notify",
      "type": "LarkMessageAction",
      "title": "VIP order notification",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_loop.item.fldSales" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "🌟 VIP large order" }],
        "content": [
          { "value_type": "text", "value": "Congratulations! You have a VIP order ¥" },
          { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
          { "value_type": "text", "value": ", customer: " },
          { "value_type": "ref", "value": "$.step_loop.item.fldCustomer" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_normal_notify",
      "type": "LarkMessageAction",
      "title": "Normal order notification",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_loop.item.fldSales" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "New order alert" }],
        "content": [
          { "value_type": "text", "value": "You have a new order ¥" },
          { "value_type": "ref", "value": "$.step_loop.item.fldAmount" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_summary",
      "type": "GenerateAiTextAction",
      "title": "Generate daily report",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "Please generate the daily order processing report for yesterday" }
        ]
      }
    }
  ]
}
```

---

## Construction tips

### Loop construction essentials

1. **Data source**: `Loop.data` MUST be given type `ref`, usually `fieldRecords` of `FindRecordAction`
2. **Loop body**: `children.links` MUST contain `kind: "loop_start"` pointing to the loop body entry
3. **Reference**: inside the loop body, reference the current element with `$.{loopStepId}.item.{fieldId}`
4. **Index**: get the current index with `$.{loopStepId}.index` (starting from 0)

### Branch construction essentials

1. **IfElseBranch**:
   - Suited to binary decisions (yes/no, greater/less than)
   - `children.links` MUST contain `if_true` and `if_false`
   - `next` can be used to point to the merge point

2. **SwitchBranch**:
   - Suited to multi-way classification (3 or more paths)
   - `label` corresponds to the order of conditions in `child_branch_list`
   - Adding a fallback branch (other) is recommended

### Field value construction

| Field type | value_type | Example |
|---------|------------|------|
| Text | `text` | `{"value_type": "text", "value": "Alice"}` |
| Number | `number` | `{"value_type": "number", "value": 100}` |
| Single select | `option` | `{"value_type": "option", "value": {"name": "Done"}}` |
| Person | `user` | `{"value_type": "user", "value": {"id": "ou_xxxx"}}` |
| Reference | `ref` | `{"value_type": "ref", "value": "$.step_1.fldxxx"}` |

---

## Avoiding common errors

### Top 10 frequent errors

| # | Error message | Cause | Solution |
|---|---------|------|---------|
| 1 | `path "xxx" does not exist in the output path tree` | Wrong ref path or nonexistent stepId | Check that the stepId is in the steps array; use the fieldId, not the field name; make sure the path starts with `$.` |
| 2 | `recordInfo.conditions must be non-empty` | `condition_list` is an empty array `[]` | Use `null` or omit the field |
| 3 | `At least one of filter info and ref info is required` | SetRecordAction/FindRecordAction lacks a targeting condition | One of `filter_info` or `ref_info` MUST be provided |
| 4 | `client token is empty` | Missing `client_token` | Pass a unique value on each request (timestamp or random string) |
| 5 | `valueType 'text' not allowed for fieldType '3'` | Wrong value format for a select type field | Use the `option` type |
| 6 | `Undefined Step Type` | An unsupported StepType was used | Use `AddRecordTrigger`, not `CreateRecordTrigger` |
| 7 | `prompt references an unknown reference from step` | The referenced stepId does not exist | Make sure the referenced step is in the steps array of the same workflow |
| 8 | `[2200] Internal Error` | 1. Duplicate steps[].id 2. next/children.links references a nonexistent step | Make sure all step ids are unique; check the references |
| 9 | Incomplete workflow structure | A Branch/Loop node lacks `children` | Only Branch (IfElseBranch/SwitchBranch) and Loop nodes need `children`; do not set it on Trigger/Action nodes |
| 10 | Nested branches are overly complex | Multiple levels of nested IfElseBranch | For 3+ paths, use SwitchBranch instead of nested IfElseBranch |

### Other common errors

**1. condition_list is an empty array**
```json
// ❌ Wrong
{ "condition_list": [] }

// ✅ Correct
{ "condition_list": null }
// or omit the field
```

**2. filter_info and ref_info provided at the same time**
```json
// ❌ Wrong
{ "filter_info": {...}, "ref_info": {...} }

// ✅ Correct (one of the two)
{ "filter_info": {...}, "ref_info": null }
{ "filter_info": null, "ref_info": {...} }
```

**3. Using the field name instead of the fieldId**
```json
// ❌ Wrong
{ "value": "$.step_1.Customer name" }

// ✅ Correct
{ "value": "$.step_1.fldXXXXXXXX" }
```

---

## See also

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — field definition reference
- [lark-base-workflow-create.md](lark-base-workflow-create.md) — create command
- [lark-base-workflow-update.md](lark-base-workflow-update.md) — update command
