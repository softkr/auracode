# Lark Base role permission configuration in detail

> **Back**: [SKILL.md](../SKILL.md) | **Related**: [role-create](lark-base-role-create.md) · [role-update](lark-base-role-update.md) · [role-get](lark-base-role-get.md)

This document describes in detail the complete JSON structure of role permissions (AdvPermBaseRoleConfig), for reference when building the `--json` parameter of `+role-create` and `+role-update`.

## 📋 Table of contents

- [Top-level structure (AdvPermBaseRoleConfig)](#top-level-structure-advpermbaseroleconfig)
- [Role types (RoleType)](#role-types-roletype)
- [Base-level permissions (BaseRuleMap)](#base-level-permissions-baserulemap)
- [Dashboard permissions (DashboardRule)](#dashboard-permissions-dashboardrule)
- [Document permissions (DocxRule)](#document-permissions-docxrule)
- [Table permissions (TableRule)](#table-permissions-tablerule)
    - [Table-level permissions (TablePerm)](#table-level-permissions-tableperm)
    - [View permissions (ViewRule)](#view-permissions-viewrule)
    - [Field permissions (FieldRule)](#field-permissions-fieldrule)
    - [Record permissions (RecordRule)](#record-permissions-recordrule)
    - [Filter conditions (FilterRuleGroup)](#filter-conditions-filterrulegroup)
- [Default permission strategy and risk control rules](#default-permission-strategy-and-risk-control-rules)
    - [Disabled by default](#disabled-by-default)
    - [Choosing permission targets](#choosing-permission-targets)
    - [Default strategy for record operations](#default-strategy-for-record-operations)
    - [field_perms construction SOP](#field_perms-construction-sop)
    - [Default strategy for view permissions](#default-strategy-for-view-permissions)

---

## Top-level structure (AdvPermBaseRoleConfig)

```json
{
  "role_name": "Finance reviewer",
  "role_type": "custom_role",
  "base_rule_map": { "copy": false, "download": false },
  "table_rule_map": { "Orders": { "perm": "edit", "...": "..." } },
  "dashboard_rule_map": { "Sales dashboard": { "perm": "read_only" } },
  "docx_rule_map": { "Document A": { "perm": "edit", "allow_download": true } }
}
```

| Field | Type | Required | Description |
|------|------|----|------|
| `role_name` | string | Yes  | Role name; cannot be empty |
| `role_type` | string | Yes  | Role type; see [RoleType](#role-types-roletype) |
| `base_rule_map` | map\<string, bool\> | Yes  | Base-level permissions; see [BaseRuleMap](#base-level-permissions-baserulemap) |
| `table_rule_map` | map\<string, TableRule\> | No  | Table permissions; the key is the table name |
| `dashboard_rule_map` | map\<string, DashboardRule\> | No  | Dashboard permissions; the key is the dashboard name |
| `docx_rule_map` | map\<string, DocxRule\> | No  | Document permissions (single-product mode only); the key is the document name |

---

## Role types (RoleType)

| Value | Description |
|------|------|
| `editor` | System role: editor |
| `reader` | System role: viewer |
| `custom_role` | Custom role |

**Note**:
- The create API (`+role-create`) supports only `custom_role`
- The update API (`+role-update`) supports  `editor` / `reader` / `custom_role`

---

## Base-level permissions (BaseRuleMap)

1. All values default to `false`; set them to `true` when they need to be enabled.
2. Include this field by default when adding or modifying a role, and it is **strictly forbidden** to set it to `true` unless the user explicitly asks.

```json
{
  "base_rule_map": {
    "copy": true,
    "download": false
  }
}
```

| Key | Description |
|-----|------|
| `copy` | Allow copying Base content |
| `download` | Allow making a copy of, downloading, and printing the Base |

---

## Dashboard permissions (DashboardRule)

```json
{
  "dashboard_rule_map": {
    "Sales dashboard": { "perm": "read_only" },
    "Internal data": { "perm": "no_perm" }
  }
}
```

| Field | Type | Description |
|------|------|------|
| `perm` | string | Dashboard permission |

**Allowed perm values**:

| Value | Description |
|----|------|
| `read_only` | Read only |
| `no_perm` | No permission |

---

## Document permissions (DocxRule)

> ⚠️ Available only in single-product mode (`is_base_solo = true`).

```json
{
  "docx_rule_map": {
    "Document A": { "perm": "edit", "allow_download": true },
    "Document B": { "perm": "read_only" }
  }
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `perm` | string | Yes | Document permission |
| `allow_download` | bool | No | Whether downloading/exporting is allowed |

**Allowed perm values**:

| Value | Description |
|----|------|
| `edit` | Can edit |
| `read_only` | Read only |
| `no_perm` | No permission |

---

## Table permissions (TableRule)

```json
{
  "table_rule_map": {
    "Orders": {
      "perm": "edit",
      "view_rule": { "..." : "..." },
      "record_rule": { "..." : "..." },
      "field_rule": { "..." : "..." }
    },
    "Users": {
      "perm": "read_only"
    }
  }
}
```

| Field | Type | Description |
|------|------|------|
| `perm` | string | Table-level permission; see [TablePerm](#table-level-permissions-tableperm) |
| `view_rule` | ViewRule | View permission configuration |
| `record_rule` | RecordRule | Record permission configuration |
| `field_rule` | FieldRule | Field permission configuration |

**Note**: When `perm` is `no_perm`, none of `view_rule`, `record_rule`, or `field_rule` needs to be set.

---

### Table-level permissions (TablePerm)

| Value | Description |
|----|------|
| `manage` | Can manage |
| `edit` | Can edit |
| `read_only` | Read only |
| `no_perm` | No permission (view, record, and field permissions cannot be set in this case) |

---

### View permissions (ViewRule)

```json
{
  "view_rule": {
    "allow_edit": true,
    "visibility": {
      "all_visible": false,
      "visible_views": ["Table view", "Kanban view"]
    }
  }
}
```

| Field | Type | Description                         |
|------|------|----------------------------|
| `allow_edit` | bool | Can add, delete, and modify views; default `false` if not mentioned |
| `visibility` | object | Visible view configuration                    |
| `visibility.all_visible` | bool | Whether all views are visible                     |
| `visibility.visible_views` | []string | List of visible view names                  |

**⚠️ Core rule: `view_rule` must contain both the `allow_edit` and `visibility` fields; neither may be omitted.**

When outputting `view_rule`, you **must** use the following complete structure and choose the template that matches the scenario:

```json
// Case A: the user asks to be able to edit/add/delete views → set allow_edit to true
{
  "view_rule": {
    "allow_edit": true,
    "visibility": {
      "all_visible": true
    }
  }
}

// Case B: the user mentions no specific view and does not ask to edit views → all visible, not editable
{
  "view_rule": {
    "allow_edit": false,
    "visibility": {
      "all_visible": true
    }
  }
}

// Case C: the user mentions specific views → only the specified views are visible
{
  "view_rule": {
    "allow_edit": false,
    "visibility": {
      "all_visible": false,
      "visible_views": ["Table view", "Kanban view"]
    }
  }
}
```

**Note**:
- When `all_visible` is `false`, `visible_views` must not be empty; at least one visible view must be specified
- Views whose `biz_type` is `query_form_view` must not be placed in `visible_views` (their visibility cannot be configured)

---

### Field permissions (FieldRule)

```json
{
  "field_rule": {
    "field_perm_mode": "specify",
    "field_perms": {
      "Amount": "edit",
      "Notes": "read",
      "Password": "no_perm"
    },
    "allow_edit_and_modify_option_fields": [],
    "allow_edit_and_download_file_fields": []
  }
}
```

| Field | Type | Description |
|------|------|------|
| `field_perm_mode` | string | Field permission mode |
| `field_perms` | map\<string, string\> | Field name → permission; effective only when `field_perm_mode` is `specify` |
| `allow_edit_and_modify_option_fields` | []string | List of field names whose options may be added/deleted/modified |
| `allow_edit_and_download_file_fields` | []string | List of field names whose attachments may be downloaded |

**Allowed field_perm_mode values**:

| Value | Description |
|----|------|
| `all_edit` | All fields are editable, but options cannot be added/deleted/modified |
| `all_read` | All fields are readable |
| `specify` | Specify field permissions (`field_perms` and option add/delete/modify permissions can additionally be set) |
| `no_perm` | No permission |

**Permission values for a single field in field_perms**:

| Value | Description |
|----|------|
| `edit` | Editable (includes add and read permissions) |
| `create` | Can add (includes read permission) |
| `read` | Readable |
| `no_perm` | No permission |

**⚠️ Important field_perms rules**:
1. Always check the field's `type` before writing
2. Formula / Lookup / AutoNumber fields **must be forcibly** downgraded to `read` or `no_perm`; setting them to `edit` is **strictly forbidden**
3. You must output all fields except the 4 system fields
4. `allow_edit_and_modify_option_fields`: configure it only when the user explicitly asks to "allow adding/deleting/modifying options"; otherwise it must be an empty array `[]`. Only SingleSelect / MultiSelect types are supported; including **Stage type fields is strictly forbidden**
5. `allow_edit_and_download_file_fields`: do not set it unless the user asks, and it can be set only when `field_perm_mode` is `specify`

---

### Record permissions (RecordRule)

```json
{
  "record_rule": {
    "record_operations": ["add"],
    "edit_filter_rule_group": {
      "conjunction": "and",
      "filter_rules": [
        {
          "conjunction": "and",
          "filters": [
            {
              "field_name": "Department",
              "operator": "is",
              "filter_values": ["Finance team"]
            }
          ]
        }
      ]
    },
    "other_record_all_read": true
  }
}
```

| Field | Type | Description |
|------|------|------|
| `record_operations` | []string | Record operation permissions; effective only when `TablePerm = edit` |
| `edit_filter_rule_group` | FilterRuleGroup | Filter conditions for editable records; this field is empty when the scope is all records |
| `other_record_all_read` | bool | Whether all records can be read. `true` when all are readable, `false` otherwise |
| `read_filter_rule_group` | FilterRuleGroup | Additional filter rules for readable records. Set only when the readable scope differs from the editable scope (requires `other_record_all_read = false`) |

**Allowed record_operations values**:

| Value | Description |
|----|------|
| `add` | Can add records |
| `delete` | Can delete records |

---

### Filter conditions (FilterRuleGroup)

```json
{
  "conjunction": "and",
  "filter_rules": [
    {
      "conjunction": "and",
      "filters": [
        {
          "field_name": "Department",
          "operator": "is",
          "field_type": "SingleSelect",
          "filter_values": ["Finance team"]
        }
      ]
    }
  ]
}
```

**FilterRuleGroup structure**:

| Field | Type | Description |
|------|------|------|
| `conjunction` | string | Logical connective: `and` / `or` |
| `filter_rules` | []FilterRule | Array of filter rules |

**FilterRule structure**:

| Field | Type | Description |
|------|------|------|
| `conjunction` | string | Logical connective, default `and` |
| `filters` | []Filter | Array of filter conditions |

**Filter structure**:

| Field | Type | Required | Description |
|------|------|------|------|
| `field_name` | string | Yes | Field name. Only fields whose `can_filter` is `true`. Must be empty when `field_type` is `CreatedUser` |
| `operator` | string | Yes | Operator; see the table below |
| `field_type` | string | Yes | Field type. Only the following are supported: SingleSelect / MultiSelect / User / CreatedUser / Stage / Number-like fields (including progress bar, rating, currency), and some Formula / LookUp fields (as determined by `can_filter = true`) |
| `reference_type` | string | Conditional | Reference type. Must be assigned when `field_type` is a formula or reference field, and must not be assigned otherwise |
| `filter_values` | []string | Conditional | Filter values. Not set when `operator` is `isEmpty` / `isNotEmpty`, and not needed when `field_type` is `User`; must be set in all other cases. The value is the option's `name` |
| `field_ui_type` | string | Conditional | Must be filled in when this field has a value |
| `is_invalid` | bool | No | Determines whether the filter condition is valid |

**Allowed operator values**:

| Value | Description |
|----|------|
| `is` | Equals |
| `isNot` | Does not equal |
| `contains` | Contains |
| `doesNotContain` | Does not contain |
| `isEmpty` | Is empty |
| `isNotEmpty` | Is not empty |
| `isGreater` | Greater than |
| `isGreaterEqual` | Greater than or equal |
| `isLess` | Less than |
| `isLessEqual` | Less than or equal |

**Note**:
- `field_type`, `field_ui_type`, and `reference_type` are filled in automatically by the server's filterFiller when a role is created/updated, so the client usually only needs to pass `field_name`, `operator`, and `filter_values`

---

## Default permission strategy and risk control rules

When building role configuration JSON, follow a **default-deny and least-privilege** strategy. Grant no permission the user did not explicitly mention, and do not widen the permission scope on your own because of "a reasonable guess" or "common practice".

### Disabled by default

The following capabilities are **disabled by default** unless the user explicitly states otherwise:

| Capability | Default | Condition to enable |
|------|--------|----------|
| Any access to tables that were not mentioned | `no_perm` | The user explicitly mentions the table |
| Dashboard access | Not configured | The user explicitly mentions the dashboard |
| `base_rule_map.copy` | `false` | The user explicitly asks to "allow copying" |
| `base_rule_map.download` | `false` | The user explicitly asks to "allow downloading/printing/copies" |
| `delete` in `record_operations` | Not included | The user explicitly says "allow deletion" or uses strong wording ("full management", "can delete and modify") |

---

### Permission ceiling rules for Editor / Reader
1. The permission configuration of Editor and Reader can be modified, but the following ceiling constraints also apply:
2. No permission item of a Reader may exceed "read only"
3. A Reader must not have any permission related to editing, adding, or deleting; an Editor's permissions can be modified, but their capability range is capped by the advanced permission feature.

### Choosing permission targets

**Note**:
- Generate configuration only for permission targets the user clearly pointed to (explicitly mentioned table names or dashboard names, or references that resolve to a single target, such as "the current table" or "this table")
- Inferring or widening permission targets from business common sense, job responsibilities, name similarity, or the past configuration of other roles is **strictly forbidden**
- Generate no permission configuration for targets the user did not explicitly mention; treat them as `no_perm`

---

### Default strategy for record operations

**Note**:
- When the user does not mention it, include `add` by default and do not include `delete` by default
- The read scope matches the edit scope by default: when the user describes only the editable scope and says nothing about the read scope, keep the readable scope the same as the editable scope and do not widen it on your own
- When the readable scope matches the editable scope, you **must not** generate `read_filter_rule_group`; set `other_record_all_read = false` and `read_filter_rule_group = null`

**⚠️ Record operation restrictions**:
1. When `perm` is `read_only`, `record_rule.record_operations` **can only be empty**
2. Adding and deleting records is **strictly forbidden** for synced tables (`is_sync = true`)

---

### field_perms construction SOP

When generating `field_perms`, relying on a vague notion of "inheritance" is **strictly forbidden**; you must follow these steps:

| Step | Operation | Description |
|------|------|------|
| 1. Set the baseline | `perm = edit` → preset all fields to `"edit"`; `perm = read_only` → preset all to `"read"` | Based on the full set of fields in `base_table_info` |
| 2. Physical downgrade | Formula / Lookup / AutoNumber and system fields → forcibly downgrade to `"read"` | Setting immutable fields to `edit` is strictly forbidden |
| 3. User overrides | Apply `no_perm` / `read` / `create` only to fields for which the user **explicitly specified** a particular permission | Fields not explicitly specified keep the baseline value |
| 4. Avoid filter misjudgment | For fields used in `filter_rules`, if the baseline is `"edit"` and the user did not ask for a downgrade → **keep `"edit"`** | Filter conditions do not affect field editability |
| 5. Filter dependency fallback | Fields appearing in `filter_rules` **must not** be omitted, and their permission is at least `"read"` | Final validation step |

**⚠️ field_perm_mode selection rules**:
1. When the user uses all-encompassing wording such as "all fields" or "every field" and does not ask for option add/delete/modify, you **must** use `all_edit` / `all_read`; turning it into a per-field `specify` is **strictly forbidden**
2. Use `specify` only in these cases: the user clearly states differing field-level requirements, the target permissions differ significantly between fields, or the user clearly asks to configure option add/delete/modify permissions
3. Automatic downgrades caused by hard constraints on system fields are **not considered** differences and do not trigger `specify`
4. With limiting qualifiers such as "only", "can only", or "some", set the fields outside the scope in the opposite direction of the qualifier

**⚠️ Synced table restriction**: for tables with `is_sync = true`, setting fields to `edit` or `create` is **strictly forbidden**

---

### Default strategy for view permissions

**Decision procedure (must be executed in order; stop at the first match)**:

1. **First determine whether the user mentioned specific view names** (e.g. "kanban view visible", "gantt chart not editable")
  - **Yes** → `all_visible = false`; `visible_views` contains only the view names (not viewIDs) the user explicitly mentioned as "visible"; views not mentioned are considered invisible
  - **No** (the user mentioned no view at all) → `all_visible = true`
2. `allow_edit` defaults to `false`; set it to `true` only when the user clearly asks to "be able to edit views", "be able to add/delete views", or "be able to manage views". When setting it to `true`, you **must** still include the `visibility` field (see view permissions Case A)
3. When `all_visible` is `false`, `visible_views` **must not be empty**; it must contain at least one view

**❌ Common error — missing `visibility` field:**
```json
// Wrong! visibility is missing
{ "view_rule": { "allow_edit": false } }
```
**✅ Correct form:**
```json
// Even when everything is visible, visibility must be written explicitly
{ "view_rule": { "allow_edit": false, "visibility": { "all_visible": true } } }
```

---

### Strong constraints between field types and filter operators

When a field is used in a record filter condition, its field type (FieldType) and the available operators (Operator) are bound in a fixed way:

**User / CreatedUser type fields:**
- Only the `contains` operator is allowed
- Exact-match operators such as `is` and `isNot` are not allowed
- No specific value needs to be given in the filter condition (the system matches the current member automatically)

**SingleSelect and Stage type fields:**
- The `is` and `isNot` operators may only be used to match a **single option**, never multiple values
- When the user expresses "the field value equals / does not equal one specific option" (e.g. "attendance status is not Present"), the Agent must use `is` / `isNot`, with filter_values containing a single value only.
- When the user expresses "the field value equals / does not equal a set of options" (e.g. "education is not Associate degree or Other"), the Agent must use `contains` / `doesNotContain` and put the multiple options into filter_values.
- filter_values for `contains` / `doesNotContain` may contain multiple values, meaning an OR relationship

**MultiSelect type fields:**
- `is` / `isNot`: filter_values may contain multiple options
  - When operator = is and A and B are selected, the meaning is that the field **contains both** A and B (A&B), not "equals A or equals B"
  - When the user expresses "contains any of the options", besides using contains, you can also use is together with filter_rules.conjunction = or
- `contains` / `doesNotContain`: express "contains any of the options / contains none of them"; filter_values may list multiple options (the system treats this as "any match"). To express "equals A or equals B", split it into multiple filter conditions combined with "or".

**Percentage fields**
- For "number" filter conditions in the query that involve percentages, restore the value the user gave exactly (percentages all become decimals). For example, "greater than 20%" becomes "greater than 0.2", and "xx rate less than 60" becomes "less than 0.6".

### Mandatory field_perms requirements for fields used in filters

When a field (system fields have no such requirement) is used in the filter conditions of "records meeting specific conditions", the system automatically applies the following **immutable constraints** based on the current table permission and record permission:

**Read/write consistency of filter fields:**
- If the table permission is edit and the field type is an [editable field], the filter field must keep edit permission unless the user explicitly asks for a downgrade.
- Downgrading a field to read because it is used as a filter condition is strictly forbidden. A filter condition only requires the field to be visible, not read-only.

**Minimum field permission when adding records:**
- If and only if the record permission includes "can add records", the field must be at least addable (create), to ensure the filter condition fields can be written correctly when records are added.
- If the current record permission is "read only", this constraint does not apply.

**Whether a field is editable (edit) is not mandatory**; it is determined by the specific permission design and is not within the scope of infra's mandatory constraints.

Field permissions applied automatically by the system as described above cannot be manually removed or lowered.