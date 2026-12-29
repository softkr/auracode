---
name: lark-base
version: 1.2.0
description:
  'Call this when using lark-cli
  to work with Lark Base: used for table creation, field management, record read/write, view configuration, history queries, and role/form/dashboard management/workflows. It also applies when rewriting the old
  +table / +field / +record
  syntax into the current command syntax. When there is a need for field design, formula fields, lookup references, cross-table calculation, row-level derived metrics or data analysis, you must also use this
  skill。'
metadata:
  requires:
    bins: ['lark-cli']
  cliHelp: 'lark-cli base --help'
---

# base

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). **Mandatory before execution:**
> Before running any `base` command, you must first read the reference document of that command, and only then call the command. **Naming rule:**
> Use only the `lark-cli base +...` form for Base business commands. If a Wiki link must be resolved first,
> you may call `lark-cli wiki ...` first. **Routing rule:** if the user wants to “import a local file into Base /
> bitable”, the first step is not `base` but `lark-cli drive +import --type bitable`. After the import finishes,
> return to `lark-cli base +...` for in-table operations.

## 1. When to use this Skill

### 1.1 Trigger conditions

Use this skill in the following situations:

- The user explicitly says they want to operate on Lark Base.
- The user wants to create, modify, query or delete tables, or manage fields, records or views.
- The user wants formula fields, lookup fields, derived metrics or cross-table calculations.
- The user wants ad-hoc statistics, aggregate analysis, comparison and sorting, or finding maximum/minimum values.
- The user wants to manage workflows, dashboards, forms or role permissions.
- The user gives a `/base/{token}` link.
- The user gives a `/wiki/{token}` link and it ultimately resolves to `bitable`.
- The user wants to rewrite the old aggregated Base syntax into the current atomic command syntax, for example rewriting the old
  `+table / +field / +record / +view / +history / +workspace` into current commands.

Do not use this skill in the following situations:

- The user is only handling authentication, initial setup, `--as user/bot` switching or scopes. In that case, first read `../lark-shared/SKILL.md`.
- The user is only discussing “data analysis / field design” in general and it is not a Base context. Do not trigger by mistake just because “statistics / formula /
  lookup” was mentioned.

### 1.2 Preconditions

1. First read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md).
2. Use only shortcut commands of the `lark-cli base +...` form for Base business commands. If the input is a Wiki link, you may first call
   `lark-cli wiki spaces get_node` to resolve the real token.
3. Once you have located the command, first read the reference of that command, and only then run the command.
4. If the user wants to import a local Excel / CSV into Base / bitable, the first step is not `base` but
   `lark-cli drive +import --type bitable`. After the import finishes, return to `lark-cli base +...` for in-table operations.
5. In a Base context, do not detour to `lark-cli api /open-apis/bitable/v1/...`.

## 2. Module and command navigation

This chapter is organized as "pick the module first, then the command". First decide which major module the goal of the user belongs to, then go into the corresponding submodule, read the reference as required and run the command.

### 2.1 Module map

| Major module      | Problems it handles                            | Included submodules / capabilities                         |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------- |
| Base module       | Manage the Base itself, or enter a Base context from a link | `base-create / base-get / base-copy`, Base / Wiki link resolution |
| Table/data module | Manage Base internal structure and daily data operations | `table / field / record / view`                  |
| Formula / Lookup module | Handle derived fields, conditional logic, cross-table calculation, fixed lookup references | Create and update `formula / lookup` fields |
| Data analysis module | One-off filtering, grouping, aggregate analysis | `data-query`                                          |
| Workflow module   | Manage automation flows                        | `workflow-list / get / create / update / enable / disable` |
| Dashboard module  | Manage dashboards and chart components         | `dashboard-* / dashboard-block-*`                          |
| Form module       | Manage forms and form questions                | `form-* / form-questions-*`                                |
| Permission/role module | Manage advanced permissions and custom roles | `advperm-* / role-*`                                   |

### 2.2 Base module

Use this to manage the Base itself, or to enter subsequent Base operations from a link the user gave.  
Module index: [`references/lark-base-workspace.md`](references/lark-base-workspace.md)

| Command        | Purpose / when to use | Required reading reference                                                                                              | Routing notes                                                              |
| -------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `+base-create` | Create a new Base | [`lark-base-base-create.md`](references/lark-base-base-create.md), [`lark-base-workspace.md`](references/lark-base-workspace.md) | Write operation. Read the reference before running. `--folder-token` and `--time-zone` are both optional |
| `+base-get`    | Get Base info    | [`lark-base-base-get.md`](references/lark-base-base-get.md), [`lark-base-workspace.md`](references/lark-base-workspace.md)       | Suited to checking info about the Base itself; does not replace reading table/field structure |
| `+base-copy`   | Copy an existing Base | [`lark-base-base-copy.md`](references/lark-base-base-copy.md), [`lark-base-workspace.md`](references/lark-base-workspace.md) | Write operation. Read the reference before running. After a successful copy, proactively report the new Base identification info |

### 2.3 Table/data module

This is the most frequently used major module; it contains four submodules: `table / field / record / view`.  
Supplementary examples: [`references/examples.md`](references/examples.md). Read it when you need to chain the complete
workflow across table / record / view.

#### 2.3.1 Table submodule

Submodule index: [`references/lark-base-table.md`](references/lark-base-table.md)

| Command                                         | Purpose / when to use        | Required reading reference                                                                                                                                                                                    | Routing notes                                                                      |
| ----------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `+table-list / +table-get`                      | List tables, or get single-table details | [`lark-base-table-list.md`](references/lark-base-table-list.md), [`lark-base-table-get.md`](references/lark-base-table-get.md)                                                                    | `+table-list` can only be run serially. `+table-get` is suited to confirming the target before delete/modify |
| `+table-create / +table-update / +table-delete` | Create, update, delete tables | [`lark-base-table-create.md`](references/lark-base-table-create.md), [`lark-base-table-update.md`](references/lark-base-table-update.md), [`lark-base-table-delete.md`](references/lark-base-table-delete.md) | Create is suited to building a table in one go. Confirm the target table before updating. For delete, if the user has made the target clear, you may run it directly with `--yes` |

#### 2.3.2 Field submodule

Ordinary field management goes here. If the field type is `formula` or `lookup`, go to the "Formula / Lookup module" below.  
Submodule index: [`references/lark-base-field.md`](references/lark-base-field.md)

| Command                                         | Purpose / when to use            | Required reading reference                                                                                                                                                                                                                                                                                   | Routing notes                                                                                                           |
| ----------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `+field-list / +field-get`                      | List field structure, or get single-field details | [`lark-base-field-list.md`](references/lark-base-field-list.md), [`lark-base-field-get.md`](references/lark-base-field-get.md)                                                                                                                                                             | Usually read `+field-list` first before writing records, writing fields or doing analysis. `+field-list` can only be run serially. `+field-get` is suited to confirming the target before delete/update |
| `+field-create / +field-update / +field-delete` | Create, update, delete ordinary fields | [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-field-delete.md`](references/lark-base-field-delete.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | Check the field property spec before writing fields. If the type is `formula / lookup`, first read the corresponding guide. For delete, if the user has made the target clear, you may run it directly with `--yes` |
| `+field-search-options`                         | Query field options              | [`lark-base-field-search-options.md`](references/lark-base-field-search-options.md)                                                                                                                                                                                                                          | Suited to option-type fields such as single select / multi select                                                       |

#### 2.3.3 Record submodule

Submodule index: [`references/lark-base-record.md`](references/lark-base-record.md), [`references/lark-base-history.md`](references/lark-base-history.md)

| Command                                                        | Purpose / when to use                                         | Required reading reference                                                                                                                                                                                                                                                                                                         | Routing notes                                                                                                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `+record-search / +record-list / +record-get`                  | Search records by keyword, read record details / export by page, or get single-record details | [`lark-base-record-search.md`](references/lark-base-record-search.md), [`lark-base-record-list.md`](references/lark-base-record-list.md), [`lark-base-record-get.md`](references/lark-base-record-get.md)                                                           | Prefer `+record-list` by default. Use `+record-search` only when the user has given an explicit search keyword. Reading data is not for aggregate analysis. The maximum `--limit` is `200`. Go to the next page only when the user clearly needs it. `+record-list` can only be run serially |
| `+record-upsert / +record-batch-create / +record-batch-update` | Create, update, batch-write records                           | [`lark-base-record-upsert.md`](references/lark-base-record-upsert.md), [`lark-base-record-batch-create.md`](references/lark-base-record-batch-create.md), [`lark-base-record-batch-update.md`](references/lark-base-record-batch-update.md), [`lark-base-shortcut-record-value.md`](references/lark-base-shortcut-record-value.md) | Run `+field-list` before writing. Write only storage fields. `+record-batch-update` is a same-value update (applies the same patch to multiple records). A single batch must not exceed `200` items. Do not handle attachments here |
| `+record-upload-attachment`                                    | Upload an attachment to an existing record                    | [`lark-base-record-upload-attachment.md`](references/lark-base-record-upload-attachment.md)                                                                                                                                                                                                                                        | Dedicated path for attachment uploads. Do not fabricate attachment values with `+record-upsert` / `+record-batch-*`                                                            |
| `lark-cli docs +media-download`                                | Download Base attachment files to local                       | [`../lark-doc/references/lark-doc-media-download.md`](../lark-doc/references/lark-doc-media-download.md)                                                                                                                                                                                                                           | Take the `file_token` of a Base attachment from the attachment field array returned by `+record-get`. **Do not use `lark-cli drive +download`** (it returns 403 for Base attachments) |
| `+record-delete / +record-history-list`                        | Delete records, or query the change history of a specific record   | [`lark-base-record-delete.md`](references/lark-base-record-delete.md), [`lark-base-record-history-list.md`](references/lark-base-record-history-list.md)                                                                                                                                                                           | For delete, if the user has made the target clear, you may run it directly with `--yes`. History queries go by `table-id + record-id`; full-table scans are not supported. `+record-history-list` can only be run serially |

#### 2.3.4 View submodule

Submodule index: [`references/lark-base-view.md`](references/lark-base-view.md)

| Command                                               | Purpose / when to use    | Required reading reference                                                                                                                                                                                              | Routing notes                                                              |
| ----------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `+view-list / +view-get`                              | List views, or get view details | [`lark-base-view-list.md`](references/lark-base-view-list.md), [`lark-base-view-get.md`](references/lark-base-view-get.md)                                                                                       | `+view-list` can only be run serially. `+view-get` is suited to checking existing view configuration |
| `+view-create / +view-delete / +view-rename`          | Create, delete, rename views | [`lark-base-view-create.md`](references/lark-base-view-create.md), [`lark-base-view-delete.md`](references/lark-base-view-delete.md), [`lark-base-view-rename.md`](references/lark-base-view-rename.md)             | Confirm the table and view type before creating. Confirm the target before deleting. If the user has made the new name clear, you may rename directly |
| `+view-get-filter / +view-set-filter`                 | Read or set filter conditions | [`lark-base-view-get-filter.md`](references/lark-base-view-get-filter.md), [`lark-base-view-set-filter.md`](references/lark-base-view-set-filter.md), [`lark-base-record-list.md`](references/lark-base-record-list.md) | Usually combined with `+record-list` to read by view filter            |
| `+view-get-sort / +view-set-sort`                     | Read or set sorting      | [`lark-base-view-get-sort.md`](references/lark-base-view-get-sort.md), [`lark-base-view-set-sort.md`](references/lark-base-view-set-sort.md)                                                                            | Field names must come from the actual structure                            |
| `+view-get-group / +view-set-group`                   | Read or set grouping     | [`lark-base-view-get-group.md`](references/lark-base-view-get-group.md), [`lark-base-view-set-group.md`](references/lark-base-view-set-group.md)                                                                        | Field names must come from the actual structure                            |
| `+view-get-visible-fields / +view-set-visible-fields` | Read or set the visible fields of a view | [`lark-base-view-get-visible-fields.md`](references/lark-base-view-get-visible-fields.md), [`lark-base-view-set-visible-fields.md`](references/lark-base-view-set-visible-fields.md)                         | Controls field order and visibility in the view. Field names must come from the actual structure |
| `+view-get-card / +view-set-card`                     | Read or set the card view | [`lark-base-view-get-card.md`](references/lark-base-view-get-card.md), [`lark-base-view-set-card.md`](references/lark-base-view-set-card.md)                                                                           | Suited to card display scenarios                                           |
| `+view-get-timebar / +view-set-timebar`               | Read or set the timeline view | [`lark-base-view-get-timebar.md`](references/lark-base-view-get-timebar.md), [`lark-base-view-set-timebar.md`](references/lark-base-view-set-timebar.md)                                                           | Suited to timeline display scenarios                                       |

### 2.4 Formula / Lookup module

If the request of the user involves derived metrics, conditional logic, text processing, date differences, cross-table calculation, or cross-table filtering then fetching values, first decide whether it belongs to this module.

By default,
consider `formula` first: suited to ordinary calculations, conditional logic, text processing, date differences, cross-table aggregation, and derived results that need to stay displayed in the table.  
Use `lookup` only when the user explicitly asks for `lookup`, or when the scenario naturally fits fixed lookup modeling
of the `from / select / where / aggregate` kind.

| Command                           | Purpose / when to use | Required reading reference                                                                                                                                                                                                   | Routing notes             |
| --------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `+field-create`（`type=formula`） | Create a formula field | [`formula-field-guide.md`](references/formula-field-guide.md), [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | Do not create directly before reading the guide |
| `+field-update`（`type=formula`） | Update a formula field | [`formula-field-guide.md`](references/formula-field-guide.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | First get the current table structure |
| `+field-create`（`type=lookup`）  | Create a lookup field | [`lookup-field-guide.md`](references/lookup-field-guide.md), [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md)   | Do not create directly before reading the guide |
| `+field-update`（`type=lookup`）  | Update a lookup field | [`lookup-field-guide.md`](references/lookup-field-guide.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md)   | For cross-table work, also get the target table structure |

### 2.5 Data analysis module

Used for one-off analysis and ad-hoc aggregate queries. If what the user wants is "the result calculated this time" and not to persist the result as a field, go to this module first.

Before entering this module, confirm a few things:

- `+data-query` only does aggregate queries (grouping, filtering, sorting, aggregate calculation); it is not used to list raw records or per-item details.
- The caller must be an administrator of the target Base and must have FA (Full Access
  / full access permission) on the target Base. Otherwise a permission error is returned.
- `+data-query` supports only allowlisted field types; fields such as `formula`, `lookup`, attachment, system and link fields cannot be used for
  `dimensions / measures / filters / sort`。

| Command       | Purpose / when to use                                           | Required reading reference                                      | Routing notes                                                                                                                                           |
| ------------- | --------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `+data-query` | Group statistics, SUM / AVG / COUNT / MAX / MIN, aggregate analysis after conditional filtering | [`lark-base-data-query.md`](references/lark-base-data-query.md) | Field names must exactly match the actual field names. Do not pull everything with `+record-list` / `+record-search` and calculate by hand. `+data-query` does not return raw records. Before use, confirm permissions and whether the field types are supported |

### 2.6 Workflow module

This is a highly constrained module. Before running any workflow command, you must first read the document and schema of that command.  
Module index: [`references/lark-base-workflow.md`](references/lark-base-workflow.md)

| Command                                | Purpose / when to use                   | Required reading reference                                                                                                                                                                                                        | Routing notes                                                               |
| -------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `+workflow-list / +workflow-get`       | List workflows, or get the full workflow structure | [`lark-base-workflow-list.md`](references/lark-base-workflow-list.md), [`lark-base-workflow-get.md`](references/lark-base-workflow-get.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md) | `+workflow-list` returns only summaries and can only be run serially. Use `+workflow-get` when you need the full structure |
| `+workflow-create / +workflow-update`  | Create or update a workflow             | [`lark-base-workflow-create.md`](references/lark-base-workflow-create.md), [`lark-base-workflow-update.md`](references/lark-base-workflow-update.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md)   | Read the schema first. Never guess `type` from natural language alone. Confirm actual table names and field names first |
| `+workflow-enable / +workflow-disable` | Enable or disable a workflow            | [`lark-base-workflow-enable.md`](references/lark-base-workflow-enable.md), [`lark-base-workflow-disable.md`](references/lark-base-workflow-disable.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md) | Confirm the target workflow before enabling/disabling. `workflow_id` and `table_id` must be distinguished by prefix |

### 2.7 Dashboard module

When the user mentions keywords such as “dashboard, data board, chart, visualization, block, component, add component, create chart”, enter this module and first read
[`lark-base-dashboard.md`](references/lark-base-dashboard.md)。

| Command                                                                       | Purpose / when to use               | Required reading reference                                                                                                                                                                                                                                                                                                                                                                                              | Routing notes                                                                   |
| ----------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `+dashboard-list / +dashboard-get`                                            | List dashboards, or get dashboard details | [`lark-base-dashboard-list.md`](references/lark-base-dashboard-list.md), [`lark-base-dashboard-get.md`](references/lark-base-dashboard-get.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md)                                                                                                                                                                                             | In a dashboard context, read the guide first. `+dashboard-list` can only be run serially |
| `+dashboard-create / +dashboard-update / +dashboard-delete`                   | Create, update, delete dashboards   | [`lark-base-dashboard-create.md`](references/lark-base-dashboard-create.md), [`lark-base-dashboard-update.md`](references/lark-base-dashboard-update.md), [`lark-base-dashboard-delete.md`](references/lark-base-dashboard-delete.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md)                                                                                                                    | Before creating, make the dashboard goal and display scenario clear. Read the current configuration before updating. Confirm the target before deleting |
| `+dashboard-block-list / +dashboard-block-get`                                | List chart components, or get single block details | [`lark-base-dashboard-block-list.md`](references/lark-base-dashboard-block-list.md), [`lark-base-dashboard-block-get.md`](references/lark-base-dashboard-block-get.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md), [`dashboard-block-data-config.md`](references/dashboard-block-data-config.md)                                                                                      | `+dashboard-block-list` can only be run serially. Read the block config document when looking at configuration details |
| `+dashboard-block-create / +dashboard-block-update / +dashboard-block-delete` | Create, update, delete chart components | [`lark-base-dashboard-block-create.md`](references/lark-base-dashboard-block-create.md), [`lark-base-dashboard-block-update.md`](references/lark-base-dashboard-block-update.md), [`lark-base-dashboard-block-delete.md`](references/lark-base-dashboard-block-delete.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md), [`dashboard-block-data-config.md`](references/dashboard-block-data-config.md) | When `data_config`, chart types or filter are involved, read the block config document. Confirm the target before deleting |

### 2.8 Form module

Manages forms themselves and form questions.  
Module index: [`references/lark-base-form.md`](references/lark-base-form.md), [`references/lark-base-form-questions.md`](references/lark-base-form-questions.md)  
Operations on form questions require `form-id`. For how to obtain it, see the references of `form-list` and `form-create`.

| Command                                                                    | Purpose / when to use    | Required reading reference                                                                                                                                                                                                                                          | Routing notes                                                       |
| -------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `+form-list / +form-get`                                                   | List forms, or get a single form | [`lark-base-form-list.md`](references/lark-base-form-list.md), [`lark-base-form-get.md`](references/lark-base-form-get.md)                                                                                                                                    | `form-id` can be obtained with `+form-list`. `+form-get` is suited to checking existing form configuration |
| `+form-create / +form-update / +form-delete`                               | Create, update, delete forms | [`lark-base-form-create.md`](references/lark-base-form-create.md), [`lark-base-form-update.md`](references/lark-base-form-update.md), [`lark-base-form-delete.md`](references/lark-base-form-delete.md)                                                        | After creating, you can continue to form question operations. Confirm the target form before update/delete |
| `+form-questions-list`                                                     | List form questions      | [`lark-base-form-questions-list.md`](references/lark-base-form-questions-list.md)                                                                                                                                                                                   | Suited to checking the existing question structure                  |
| `+form-questions-create / +form-questions-update / +form-questions-delete` | Create, update, delete questions | [`lark-base-form-questions-create.md`](references/lark-base-form-questions-create.md), [`lark-base-form-questions-update.md`](references/lark-base-form-questions-update.md), [`lark-base-form-questions-delete.md`](references/lark-base-form-questions-delete.md) | Confirm `form-id` first. Confirm the target question before update/delete |

### 2.9 Permission/role module

Enables advanced permissions and manages Base custom roles.  
When `+advperm-enable / +advperm-disable / +role-*` are involved,
the operating user must be a Base administrator; otherwise a permission error is returned.

| Command                                      | Purpose / when to use    | Required reading reference                                                                                                                                                                                                                             | Routing notes                                                                                                                                  |
| -------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `+advperm-enable / +advperm-disable`         | Enable or disable advanced permissions | [`lark-base-advperm-enable.md`](references/lark-base-advperm-enable.md), [`lark-base-advperm-disable.md`](references/lark-base-advperm-disable.md)                                                                                        | Must be enabled before managing roles. Disabling is a high-risk operation that invalidates existing custom roles                               |
| `+role-list / +role-get`                     | List roles, or get role details | [`lark-base-role-list.md`](references/lark-base-role-list.md), [`lark-base-role-get.md`](references/lark-base-role-get.md), [`role-config.md`](references/role-config.md)                                                                             | `+role-list` can only be run serially. `+role-get` is suited to checking the full permission configuration                                     |
| `+role-create / +role-update / +role-delete` | Create, update, delete roles | [`lark-base-role-create.md`](references/lark-base-role-create.md), [`lark-base-role-update.md`](references/lark-base-role-update.md), [`lark-base-role-delete.md`](references/lark-base-role-delete.md), [`role-config.md`](references/role-config.md) | `+role-create` supports only `custom_role`. `+role-update` uses Delta Merge, and `role_name` and `role_type` must be passed with their current values even if unchanged. `+role-delete` is irreversible |

## 3. Base common knowledge

The English name of Lark Base is `Base`, and its former name is `Bitable`. So the
`bitable` that appears in old documents, returned fields, parameter names and error messages is mostly for historical compatibility and does not mean a different command system should be used.

### 3.1 Field categories and writability

| Field type     | Meaning              | Usable directly as a write target of `+record-upsert / +record-batch-create / +record-batch-update` | Description                                                        |
| -------------- | -------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Storage field  | Actually stores user input data | Yes                                                              | Common examples: text, number, date, single select, multi select, user, link        |
| Attachment field | Stores file attachments | Must not be written directly like an ordinary field                               | Upload attachments with `+record-upload-attachment`, download attachments with `lark-cli docs +media-download` |
| System field   | Maintained automatically by the platform | No                                                              | Common examples: created time, updated time, creator, modifier, auto number        |
| `formula` field | Computed by expression | No                                                                                 | Read-only field                                                                    |
| `lookup` field | Looked up via cross-table rules | No                                                                        | Read-only field                                                                    |

### 3.2 Mental model for choosing a task path

| User request                              | Preferred approach                                                   | Wrong paths to avoid                                                                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One-off analysis / ad-hoc statistics      | `+data-query`                                                        | Do not pull everything with `+record-list` / `+record-search` and calculate by hand                                                                               |
| Result must stay displayed in the table   | `formula` field                                                      | Do not give only a one-off manual analysis result                                                                                                                 |
| User explicitly asks for lookup, or it is inherently a fixed lookup configuration | `lookup` field           | Do not reach for lookup by default. First decide whether formula is more suitable                                                                                 |
| Read raw record details / keyword search / export | `+record-search / +record-list / +record-get`                | Do not use `+data-query` as a data reading command                                                                                                                |
| Upload an attachment to a record          | `+record-upload-attachment`                                          | Do not fabricate attachment values with `+record-upsert` / `+record-batch-*`                                                                                      |
| Download attachment files of a record     | `lark-cli docs +media-download --token <file_token> --output <path>` | Take `file_token` from the attachment field returned by `+record-get`. For usage, see [`../lark-doc/references/lark-doc-media-download.md`](../lark-doc/references/lark-doc-media-download.md) |
| Read filtered by a view                   | `+view-set-filter` + `+record-list`                                  | Do not skip view filtering and guess conditions directly                                                                                                          |
| Import local Excel / CSV into Base        | `lark-cli drive +import --type bitable`                              | Do not wrongly go to `+base-create`, `+table-create` or `+record-upsert`                                                                                          |

### 3.3 Table names, field names and expression references

1. Table names and field names must exactly match the actual returned values, and their source must be `+table-list / +table-get / +field-list`.
2. Do not guess names from natural language alone, and do not rewrite on your own the table names or field names the user said.
3. `formula / lookup / data-query / workflow`
   names appearing in these must match exactly as well. Expression references, where conditions, DSL field names and workflow configuration all follow the same rule.
4. In cross-table situations you must additionally read the target table structure; looking only at the current table is not enough.

### 3.4 Tokens and links

This is a high-priority chapter. If the user input contains a link or token, or an error mentions `baseToken` / `wiki_token` /
`obj_token`, come back here first and check.

| Input type                     | Correct handling                                 | Description                                                                                                                                                                |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct Base link `/base/{token}` | Extract the token directly and use it as `--base-token` | Do not use the full URL as `--base-token`                                                                                                                         |
| Wiki link `/wiki/{token}`      | First `wiki.spaces.get_node`, then use `node.obj_token` | Do not use `wiki_token` directly as `--base-token`                                                                                                                 |
| `?table={id}` in the URL       | First determine the object type by prefix        | If it starts with `tbl`, it is a table `table-id` and can be used as `--table-id`. If it starts with `blk` it is a dashboard `dashboard-ID`, with `wkf` a `workflow-ID`, with `ldx` an embedded document, so do not treat any of these as `--table-id` |
| `?view={id}` in the URL        | Extract as `--view-id`                           | Suited to locating a view directly                                                                                                                                         |

| `obj_type` returned by `lark-cli wiki spaces get_node` | Next route             | Description                                                                                                       |
| ------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bitable`                                         | Prefer `lark-cli base +...` | If no shortcut supports it, use `lark-cli base <resource> <method>`. Do not detour to `lark-cli api /open-apis/bitable/v1/...` |
| `docx`                                            | Switch to the document / Drive related skill | Do not continue using the Base commands of this skill                                          |
| `sheet`                                           | Switch to the Sheets related skill | Do not continue using the Base commands of this skill                                                    |
| `slides`                                          | Switch to the Drive related skill | Do not continue using the Base commands of this skill                                                     |
| `mindnote`                                        | Switch to the Drive related skill | Do not continue using the Base commands of this skill                                                     |

### 3.5 Identity selection and permission downgrade strategy

A Base is usually a personal or team resource of the user. **By default,
prefer `--as user` (user identity) to perform all Base operations**, and always specify the identity explicitly.

- **`--as user` (recommended)**: operate on Bases the currently logged-in user can access, using that user identity. In mavis, if not yet authorized, first run the following to
  `lark-cli auth login --recommend`
  get the full set of recommended scopes (including the common Base read/write scopes). If you are still told that a specific base scope is missing (e.g.
  `base:record:update`), then per `cli-skills/lark-shared/SKILL.md`
  §Agent-initiated authentication, run incremental authorization using its canonical template.

- **`--as bot` (downgrade)**: downgrade to this only when the user identity lacks permission and the bot identity actually has access to the target Base. The bot cannot see the private resources of the user, and actions run as the app identity.

**Execution rules**:

1. All operations use `--as user` first by default.
2. If the user identity returns a permission error, first determine whether it is a **non-retryable error code** (e.g.
   `91403`). If it is, **stop immediately** and, without retrying or downgrading, follow the
   insufficient-permission handling procedure in `lark-shared` to guide the user to resolve it.
3. If it is not a non-retryable error code, check whether the error response contains permission escalation hints such as `permission_violations` / `hint`:
   - **If there is an escalation hint**: follow the
     insufficient-permission handling procedure in `lark-shared` and first guide the user to complete permission escalation of the user identity (`auth login --scope`). After confirming the escalation succeeded,
     retry with `--as user`.
   - **If there is no escalation hint** (e.g. no resource-level access, not a missing scope): switch to `--as bot` and retry **only once**.
4. If the bot identity also returns a permission error, **stop retrying immediately** and, according to the error response, follow the `lark-shared`
   procedure to guide the user to resolve it (guide them to enable the scope in the developer console or check resource access permission).
5. Skip user and use `--as bot` directly only when the user explicitly asks to "operate with the app identity / bot identity".

**Additional notes**:

- User fields: note the difference between `user_id_type` and the execution identity (user / bot).

## 4. Execution rules

### 4.1 Standard execution order

1. First decide which module the task belongs to and pick the command family.
2. If the user gives a link, resolve the token first; do not mistake a wiki token, a full URL or another object ID for `base_token`.
3. Obtain the structure first, then write the command; do not guess table names, field names or expression references.
4. Once you have located the command, first read the corresponding reference, and only then run the command.
5. Run the command and decide the next step from the returned result.
6. When replying, return the key results together with information on what can be done next, so the agent can easily chain the next step.

### 4.2 Rules that must not be broken

1. Obtain the structure first, then write the command. At minimum get the current table structure first, and for cross-table work also get the target table structure.
2. Do not guess table names, field names or expression references; always follow the actual returned values.
3. Use only atomic commands. Do not fall back to the following old aggregated forms:
   `+table / +field / +record / +view / +history / +workspace`。
4. Read the field structure before writing records. Run `+field-list` first, then build write values to match the field types.
5. Check the field property spec before writing fields. Read `lark-base-shortcut-field-properties.md` first, and only then
   build the JSON of `+field-create / +field-update`.
6. Write only writable fields. System fields, attachment fields, `formula` and `lookup` are by default not targets of ordinary record writes.
7. Separate aggregate analysis from data reading. Use `+data-query` for statistics, `+record-search` for keyword search, and the following for details:
   `+record-list / +record-get`。
8. Run filtered queries through view capabilities. First set the filter with `+view-set-filter`, then read with `+record-list`.
9. In a Base context, do not detour to the raw API, and do not switch to `lark-cli api /open-apis/bitable/v1/...`.
10. Standardize on `--base-token`; do not use the old `--app-token`.
11. In a workflow context, read the schema first, and do not guess `type` from natural language alone.
12. In a dashboard context, read the guide first. If charts, data boards or block are mentioned, go into the dashboard module first.
13. In a formula / lookup context, read the guide first. Do not create or update directly before reading the guide.

### 4.3 Concurrency, paging and batch limits

- `+table-list / +field-list / +record-list / +view-list / +record-history-list / +role-list / +dashboard-list / +dashboard-block-list / +workflow-list`
  Concurrent calls are forbidden; run serially only.
- When paging with `+record-list`, the maximum `--limit` is `200`. After fetching the first batch,
  check `has_more`, and go to the next page only when the user has made clear that more data is needed.
- A single batch write must not exceed `200` items.
- For consecutive writes to the same table, you must write serially, with a `0.5–1` second delay between batches.

### 4.4 Confirmation and reply rules

- For a view rename, if the user has made clear "which view to rename to what", just run `+view-rename` directly.
- For record / field / table deletion, if the user has clearly said to delete and the target is unambiguous, you may run `+record-delete / +field-delete / +table-delete`
  directly with `--yes`.
- If the deletion target is still ambiguous, first confirm with `+record-get / +field-get / +table-get` or the corresponding list command.
- `+base-create / +base-copy`
  On success, you must proactively report the identification info of the new Base in your reply. If the result has an accessible link, include it too.
- If a Base is created or copied with the bot identity, the shortcut automatically attempts to additionally grant
  `full_access` to the current CLI user, and returns
  `permission_grant` in the output. The agent does not need to orchestrate a separate authorization manually. Owner transfer must be confirmed separately; never perform it on your own.

## 5. Common errors and recovery

| Error / symptom                                     | Meaning                                                         | Recovery action                                                                                                                                                                  |
| --------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1254064`                                           | Date format error                                               | Use a millisecond timestamp, not a string / seconds                                                                                                                              |
| `1254068`                                           | Hyperlink format error                                          | Use a `{text, link}` object                                                                                                                                                      |
| `1254066`                                           | User field error                                                | Use `[{id:"ou_xxx"}]` and check `user_id_type`                                                                                                                                   |
| `1254045`                                           | Field name does not exist                                       | Check the field name (including spaces and letter case)                                                                                                                          |
| `1254015`                                           | Field value type mismatch                                       | `+field-list` first, then build to match the type                                                                                                                                |
| `param baseToken is invalid` / `base_token invalid` | A wiki token, workspace token or other token was used as `base_token` | If the input came from `/wiki/...`, first get the real `obj_token` with `lark-cli wiki spaces get_node`. If `obj_type=bitable`, retry with `node.obj_token` as `--base-token` and do not detour to `bitable/v1` |
| `not found` and the user gave a wiki link           | Common when a wiki token is used as a base token                | Do not detour to `bitable/v1`; first go back and check the wiki resolution                                                                                                       |
| formula / lookup creation failure                   | The guide was not read or the structure is invalid              | First read `formula-field-guide.md` / `lookup-field-guide.md` and rebuild the request following the guide                                                                        |
| System field / formula field write failure          | A read-only field was treated as writable                       | Write to storage fields, and let formula / lookup / system fields produce the computed results automatically                                                                     |
| `1254104`                                           | Batch exceeds 200 items                                         | Split into multiple calls                                                                                                                                                        |
| `1254291`                                           | Concurrent write conflict                                       | Serial writes + delay between batches                                                                                                                                            |
| `91403`                                             | No permission to access the Base                                | **Do not retry**. Follow the insufficient-permission handling procedure in `lark-shared` to guide the user to resolve the permission problem                                      |
