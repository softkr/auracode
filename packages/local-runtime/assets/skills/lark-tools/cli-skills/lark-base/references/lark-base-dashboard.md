# Dashboard (dashboard/data board) module guide

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

A Dashboard is the data visualization board of a Base; it turns table data into **components** (charts, metric cards, etc.) and displays them.

## Core concepts

- **Dashboard**: a container holding multiple components
- **Block (component)**: an individual visualization element of a dashboard (column, line, pie chart, metric card, etc.)
- **data_config**: the data source configuration of a component (table name, fields, grouping, etc.)

## Capabilities at a glance

| What you want to do | Commands to use | Key documents |
|------|-----------|---------|
| Create/delete/rename | `+dashboard-create/delete/update` | “Dashboard management” further down this page |
| Add a component to a dashboard | `+dashboard-block-create` | Read [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) first, then [dashboard-block-data-config.md](dashboard-block-data-config.md) |
| Modify a component | `+dashboard-block-update` | Read [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md) first, then [dashboard-block-data-config.md](dashboard-block-data-config.md) |
| Check the components of a dashboard | `+dashboard-get` or `+dashboard-block-list` | “View a dashboard” further down this page |
| Intelligently rearrange the component layout | `+dashboard-arrange` | [lark-base-dashboard-arrange.md](lark-base-dashboard-arrange.md) |

## Typical scenario workflows

### Scenario 1: Create a dashboard from scratch

Example: building a sales data analysis dashboard

```bash
# Step 1: create an empty dashboard
lark-cli base +dashboard-create --base-token xxx --name "Sales data analysis"
# Record the returned dashboard_id

# Step 2: get data source information
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# Step 3: plan the components to create (decide component types and count according to user requirements)
# e.g. total sales (metric card), monthly trend (line chart), product category share (pie chart)

# Step 4: create the components in order (must run serially, no concurrent execution)
# Important: before creating components, read [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) to understand the command parameters
# Then read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the data_config structure, component types and filter rules

# Component 1
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "Total sales" \
  --type statistics \
  --data-config '{"table_name":"Orders","series":[{"field_name":"Amount","rollup":"SUM"}]}'

# Component 2 (run after the previous one finishes)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "Monthly trend" \
  --type line \
  --data-config '{"table_name":"Orders","series":[{"field_name":"Amount","rollup":"SUM"}],"group_by":[{"field_name":"Month","mode":"integrated"}]}'

# Continue creating the remaining components...

# Step 5: once the components are created, intelligently rearrange the layout with the arrange command (optional but recommended)
# The default layout may not look good; arrange automatically optimizes the layout according to the number and types of components
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

### Scenario 2: Add a new component to an existing dashboard

```bash
# Step 1: list dashboards and locate the current dashboard
lark-cli base +dashboard-list --base-token xxx
# Obtain the target dashboard_id

# Step 2: plan the component type and data source according to the user request
# It is recommended to first check the existing components of the current dashboard, to avoid duplicate creation or for reference
lark-cli base +dashboard-get --base-token xxx --dashboard-id blk_xxx

# Step 3: get data source information
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# Step 4: create the new components in order (must run serially, no concurrent execution)
# Important: first read [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) to understand the command parameters
# Then read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the data_config structure
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "New component name" \
  --type column \
  --data-config '{...}'
```

### Scenario 3: Edit an existing component

> [!IMPORTANT]
> `+dashboard-block-update` **cannot modify the `type` (chart type) of a component**; it can only update `name` and `data_config`.
> To change the component type, you must delete the component and then create it again.

```bash
# Step 1: list dashboards and locate the current dashboard
lark-cli base +dashboard-list --base-token xxx

# Step 2: find the target component in the component list
lark-cli base +dashboard-block-list --base-token xxx --dashboard-id blk_xxx
# Obtain the target block_id
# Note: refer to existing components, or check whether you are creating a similar component twice

# Step 3: get the current details of the component
lark-cli base +dashboard-block-get --base-token xxx --dashboard-id blk_xxx --block-id chtxxxxxxxx

# Step 4: prepare the update according to the edit request of the user
# If the edit request includes a data source change, you must first get the data source information
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# Step 5: run the update
# Important: first read [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md) to understand the command parameters
# Then read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the data_config update rules
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --data-config '{...}'
```

### Scenario 4: Rearrange the dashboard layout

Use when the user explicitly asks to rearrange or beautify the layout of an existing dashboard.

> [!CAUTION]
> - The arrangement result is an **intelligent recommendation by the server** and may not fully match user expectations
> - Specific positions cannot be specified (e.g. “A in the first row, B in the second row”). The arrangement logic is **adaptive**
> - Automatically calling it on an existing dashboard when the user has not explicitly asked is **not recommended**

```bash
# Step 1: list dashboards and find the target dashboard
lark-cli base +dashboard-list --base-token xxx

# Step 2: run the intelligent rearrangement
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

### Scenario 5: Read the current state of a dashboard or component

**Choose the query approach:**
- To see the overall dashboard structure (including theme and all component names and types) → **Approach A**
- To quickly see only which components exist → **Approach B**
- To see the detailed data_config of a specific component → **Approach C**

```bash
# Step 1: list dashboards and locate the current dashboard
lark-cli base +dashboard-list --base-token xxx

# Step 2: check details according to the user request

# Approach A: get the overall state of the dashboard (including the list of all components)
lark-cli base +dashboard-get --base-token xxx --dashboard-id blk_xxx

# Approach B: list all components
lark-cli base +dashboard-block-list --base-token xxx --dashboard-id blk_xxx

# Approach C: get the detailed configuration of a specific component
lark-cli base +dashboard-block-get --base-token xxx --dashboard-id blk_xxx --block-id chtxxxxxxxx

# Finally: organize the current state information you obtained and tell the user
```

## Component type selection

The component `type` determines the display form:

| What the user wants to see | type to choose | Description |
|-------------|------------|------|
| Data trend (change over time) | line | Line chart component |
| Category comparison (which is higher or lower) | column | Column chart component |
| Share distribution (proportion of each part) | pie | Pie chart component |
| Single key metric | statistics | Metric card component |
| Rich-text description/title/annotation | text | Text component (Markdown supported) |

Component type details and full data_config rules: [dashboard-block-data-config.md](dashboard-block-data-config.md)

## Frequently asked questions

**Q: How do I write the component creation command and data_config?**
A:
1. First read [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) to understand parameters such as `--name`, `--type`, `--data-config`
2. Then read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand:
   - Copyable templates for all component types
   - The filter condition format
   - The field type and operator mapping table

**Q: Why did component creation fail?**
A: Common causes:
- table_id was used in `table_name` instead of the table name (you must use the table name, e.g. “Orders”)
- `series` and `count_all` are both present (they are mutually exclusive, so choose one)
- Field name typo (use only actual field names obtained with `+field-list`; no guessing)
- Components were created concurrently (run serially, the next one after the previous one finishes)

**Q: Can I create multiple components at once?**
A: No, they must be run serially. Run the next one after the previous `+dashboard-block-create` finishes.

**Q: Can the `type` of a component be changed after creation?**
A: No. `+dashboard-block-update` can modify only `name` and `data_config`, not `type`.

**Q: How do I write the component update command and data_config?**
A:
1. First read [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md) to understand the update parameters
2. Then read [dashboard-block-data-config.md](dashboard-block-data-config.md) to understand the data_config structure

**data_config update strategy (top-level key merge)**:
- Pass only the top-level fields to modify (e.g. `series`, `filter`)
- Top-level fields you do not pass (e.g. `group_by`) automatically keep their original values
- However, the inside of each passed field is **replaced entirely** (e.g. passing a new `filter` completely overwrites the old `filter`)

**Q: What is the benefit of checking existing components?**
A: Checking existing components before “adding a new component” or “editing a component” lets you:
- Understand which visualizations the current dashboard has
- Avoid creating similar components twice
- Use the data_config structure of existing components as a template

## Command detail documents

| CLI command | Description | Detail document |
|----------|------|----------|
| `+dashboard-list` | List all dashboards | [lark-base-dashboard-list.md](lark-base-dashboard-list.md) |
| `+dashboard-get` | Get dashboard details (including all components)| [lark-base-dashboard-get.md](lark-base-dashboard-get.md) |
| `+dashboard-create` | Create a dashboard | [lark-base-dashboard-create.md](lark-base-dashboard-create.md) |
| `+dashboard-update` | Modify a dashboard | [lark-base-dashboard-update.md](lark-base-dashboard-update.md) |
| `+dashboard-delete` | Delete a dashboard | [lark-base-dashboard-delete.md](lark-base-dashboard-delete.md) |
| `+dashboard-arrange` | Intelligently rearrange the layout | [lark-base-dashboard-arrange.md](lark-base-dashboard-arrange.md) |
| `+dashboard-block-list` | List components | [lark-base-dashboard-block-list.md](lark-base-dashboard-block-list.md) |
| `+dashboard-block-get` | Get single component details | [lark-base-dashboard-block-get.md](lark-base-dashboard-block-get.md) |
| `+dashboard-block-create` | Create a component | [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) |
| `+dashboard-block-update` | Update a component | [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md) |
| `+dashboard-block-delete` | Delete a component | [lark-base-dashboard-block-delete.md](lark-base-dashboard-block-delete.md) |
