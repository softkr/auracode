# dashboard block data_config reference

The `data_config` field of a Block varies by `type`. This document describes all the shared structures.

## Supported component types (`type` enum values)

| type value | Description |
|---------|------|
| `column` | Column chart |
| `bar` | Bar chart |
| `line` | Line chart |
| `pie` | Pie chart |
| `ring` | Donut chart |
| `area` | Area chart |
| `combo` | Combo chart |
| `scatter` | Scatter chart |
| `funnel` | Funnel chart |
| `wordCloud` | Word cloud |
| `radar` | Radar chart |
| `statistics` | Metric card |
| `text` | Text (Markdown supported) |

## Field type and operator quick reference (for AI decisions)

> `type` field mapping returned by `+field-list`: number (number), text (text), select (single select), multi_select (multi select), datetime (date/time), checkbox (checkbox), user (user)

```
Text/phone/URL/email:  is, isNot, contains, doesNotContain, isEmpty, isNotEmpty
Number/currency/progress:      is, isNot, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty
Single select:          is, isNot, isEmpty, isNotEmpty
Multi select:          is, isNot, contains, doesNotContain, isEmpty, isNotEmpty
Date/time:          is, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty
Checkbox:           is (value: true/false)
User/creator/modifier:  is, isNot, isEmpty, isNotEmpty
```

## data_config common structure

| Field | Type | Description |
|------|------|------|
| `table_name` | string | Name of the table to link |
| `series` | `[{ "field_name": "xxx", "rollup": "SUM" }]` | Metric/Y axis (choose one of this or `count_all`). rollup supports `SUM` / `MAX` / `MIN` / `AVERAGE` |
| `count_all` | boolean | COUNTA aggregation, counts all records (choose one of this or `series`) |
| `group_by` | `[{ "field_name": "xxx", "mode": "integrated", "sort": {...} }]` | X-axis grouping dimension. `mode` required, `sort` optional. See the description below |
| `filter` | object | Filter conditions |
| `filter.conjunction` | `"and"` / `"or"` | Filter logic |
| `filter.conditions` | `[{ "field_name", "operator", "value" }]` | Array of filter conditions. The value type varies by field type (see the filter format rules below) |

### Special structure of the text type

`text` type components display rich text and **need no data source configuration** (no `table_name`, `series`, `group_by`, `filter`).

| Field | Type | Description |
|------|------|------|
| `text` | string | **Required**. Markdown syntax supported. See the description below |

**Supported Markdown syntax:**

| Syntax | Example | Effect |
|------|------|------|
| Level 1 heading | `# Heading` | Large heading |
| Level 2 heading | `## Heading` | Medium heading |
| Level 3 heading | `### Heading` | Small heading |
| Bold | `**text**` | **text** |
| Italic | `*text*` | *text* |
| Strikethrough | `~~text~~` | ~~text~~ |
| Numbered list | `1. item` | 1. item |
| Bulleted list | `- item` | - item |

> **Note**: any Markdown syntax not listed above (links, images, code blocks, tables, etc.) is not supported.

## group_by details

### mode enum values

| mode | Meaning | When to use |
|------|------|----------|
| `integrated` | Aggregate grouping (default) | Most situations. Statistics grouped by field value |
| `enumerated` | Split multi-value statistics | For multi-value fields such as multi select and user, splits each option/user and counts them separately |

> Multi-value fields such as multi select and user use `enumerated` by default; other fields use `integrated` by default.

### sort ordering

| sort.type | Meaning | Typical situation |
|-----------|------|----------|
| `group` | Sort by horizontal axis value | Months ascending, category names alphabetically |
| `value` | Sort by vertical axis value | Sales from largest to smallest |
| `view` | Record order of the data source | Keeps the row order of the source table (rarely used) |

`sort.order`: `asc` (ascending) / `desc` (descending)

Example — column chart in descending order of sales:

```json
{
  "table_name": "Orders",
  "series": [{ "field_name": "Amount", "rollup": "SUM" }],
  "group_by": [{ "field_name": "Category", "mode": "integrated", "sort": {"type": "value", "order": "desc"} }]
}
```

## filter format rules

**Basic structure:**

```json
{
  "filter": {
    "conjunction": "and",
    "conditions": [
      { "field_name": "field name", "operator": "operator", "value": "value" }
    ]
  }
}
```

**Multiple condition example (and/or):**

```json
{
  "filter": {
    "conjunction": "and",
    "conditions": [
      { "field_name": "Status", "operator": "is", "value": "Done" },
      { "field_name": "Amount", "operator": "isGreater", "value": 1000 }
    ]
  }
}
```

**Operators:**

| Operator | Meaning | value required |
|--------|------|---------------|
| `is` | Equals | Required |
| `isNot` | Does not equal | Required |
| `contains` | Contains | Required |
| `doesNotContain` | Does not contain | Required |
| `isEmpty` | Is empty | Not required |
| `isNotEmpty` | Is not empty | Not required |
| `isGreater` | Greater than | Required |
| `isGreaterEqual` | Greater than or equal | Required |
| `isLess` | Less than | Required |
| `isLessEqual` | Less than or equal | Required |

**value format by field type:**

| Field type | value type | Usable operators | Example |
|----------|-----------|-----------|------|
| Text / phone / URL | string | is, isNot, contains, doesNotContain, isEmpty, isNotEmpty | `{"field_name":"Name","operator":"contains","value":"Al"}` |
| Number | number | is, isNot, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty | `{"field_name":"Amount","operator":"isGreater","value":0}` |
| Single select | string (option name) | is, isNot, isEmpty, isNotEmpty | `{"field_name":"Status","operator":"is","value":"Done"}` |
| Multi select | string[] (select several) / string (select one) | is, isNot, contains, doesNotContain, isEmpty, isNotEmpty | For several, pass an array like `["Tag1","Tag2"]`; for one, pass a single string |
| Date/time / created time / modified time | number (Unix millisecond timestamp, 13 digits) | is, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty | `{"field_name":"Created date","operator":"isGreater","value":1704038400000}` |
| Checkbox | boolean | is | `{"field_name":"Reviewed","operator":"is","value":true}` |
| User / creator / modifier | string or string[] (user ID, format `ou_xxx`) | is, isNot, isEmpty, isNotEmpty | `{"field_name":"Owner","operator":"is","value":"ou_xxxxxxxxxxxxxxxx"}` |
| All types (empty/not empty) | no value needed | isEmpty, isNotEmpty | `{"field_name":"Notes","operator":"isEmpty"}` |

> The `value` type is `string | number | boolean | string[]`, and you must use the correct format matching the field type

## Constraints and local validation

- Required and mutually exclusive
  - Required for chart types: `table_name`
  - Required for the text type: `text`
  - Mutually exclusive: choose one of `series` and `count_all`, and at least one must be provided (chart types only)
  - **Not supported** for the text type: `series`, `count_all`, `group_by`, `filter`
- Length/structure
  - `group_by` has at most 2 entries. `field_name` is required in each entry
  - `group_by[].sort.type` values are `group|value|view`, `order` values are `asc|desc`
- Normalization (handled automatically by the CLI)
  - `series[].rollup` is automatically converted to uppercase (e.g. `sum` → `SUM`)
  - `group_by[].sort.type/order` is automatically converted to lowercase
- Local validation (can be skipped with `--no-validate`)
  - `+dashboard-block-create` lightly validates `data_config` by default; on failure it aggregates the errors and gives fix suggestions
  - `+dashboard-block-update` does no strong type checking; the backend validates the individual fields
  - You only need to pass valid JSON. The CLI does not rewrite your business meaning on its own

## Copyable templates

**Choose a template by intent:**
- Compare values across categories → column / bar chart
- See trend changes → line / area chart
- See share distribution → pie / donut chart / word cloud
- Compare multiple metrics → combo chart
- See the relationship between two variables → scatter chart
- See stage-by-stage conversion → funnel chart
- See multi-dimensional ratings → radar chart
- Display a single metric → metric card (numeric statistic or record count)

Minimal column chart:

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "number field", "rollup": "SUM" }],
  "group_by": [{ "field_name": "group field", "mode": "integrated" }]
}
```

Minimal pie/donut chart (share of row count by classification field):

```json
{
  "table_name": "table name",
  "count_all": true,
  "group_by": [{ "field_name": "classification field", "mode": "integrated" }]
}
```

Line chart (monthly trend):

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "Amount", "rollup": "SUM" }],
  "group_by": [{ "field_name": "Month", "mode": "integrated", "sort": {"type":"group","order":"asc"} }]
}
```

Bar chart (horizontal):

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "number field", "rollup": "SUM" }],
  "group_by": [{ "field_name": "group field", "mode": "integrated" }]
}
```

Area chart (filled trend):

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "number field", "rollup": "SUM" }],
  "group_by": [{ "field_name": "time field", "mode": "integrated", "sort": {"type":"group","order":"asc"} }]
}
```

Combo chart (comparing multiple metrics, e.g. column + line):

```json
{
  "table_name": "table name",
  "series": [
    { "field_name": "Metric1", "rollup": "SUM" },
    { "field_name": "Metric2", "rollup": "SUM" }
  ],
  "group_by": [{ "field_name": "classification field", "mode": "integrated" }]
}
```

Scatter chart (correlation of two variables):

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "Y-axis field (number/metric)", "rollup": "SUM" }],
  "group_by": [{ "field_name": "X-axis field (category/dimension)", "mode": "integrated" }]
}
```

Funnel chart (stage-by-stage conversion):

```json
{
  "table_name": "table name",
  "series": [{ "field_name": "number field", "rollup": "SUM" }],
  "group_by": [{ "field_name": "stage field", "mode": "integrated" }]
}
```

Word cloud (text frequency):

```json
{
  "table_name": "table name",
  "count_all": true,
  "group_by": [{ "field_name": "text field", "mode": "integrated" }]
}
```

Radar chart (multi-dimensional ratings):

```json
{
  "table_name": "table name",
  "series": [
    { "field_name": "Dimension1", "rollup": "SUM" },
    { "field_name": "Dimension2", "rollup": "SUM" },
    { "field_name": "Dimension3", "rollup": "SUM" }
  ],
  "group_by": [{ "field_name": "classification field", "mode": "integrated" }]
}
```

Metric card (numeric statistic):

```json
{
  "table_name": "data table",
  "series": [{ "field_name": "number", "rollup": "SUM" }]
}
```

Metric card (record count statistic):

```json
{
  "table_name": "data table",
  "count_all": true
}
```

Text component (Markdown rich text):

```json
{
  "text": "# 🚀 Level 1 heading\nThis is an example of **bold** *italic* ~~strikethrough~~.\n\n## 📌 Level 2 heading\n1. Numbered list item 1\n2. Numbered list item 2\n\n### 📌 Level 3 heading\n- Bulleted list item 1\n- Bulleted list item 2"
}
```

> **Note**: text type components do not need data-source-related fields such as `table_name`, `series`, `group_by`, `filter`.

## Common errors and fixes

- `series` and `count_all` both present
  - Symptom: the backend/local validation raises a mutual exclusion error
  - Fix: see the either-or rule in the “Key constraints” section
- `table_name` missing
  - Symptom: local validation reports a missing required field
  - Fix: specify the data source table name (use the table name, not the table ID)
- `series[].rollup` has incorrect letter case/value
  - Symptom: local validation reports an unsupported enum value
  - Fix: change to one of `SUM|MAX|MIN|AVERAGE` (case-insensitive, the CLI normalizes to uppercase. For counting, use `count_all:true`)
- `group_by` has more than 2 entries or a field name is empty
  - Fix: keep only the first 2, or fill in `field_name`
- Invalid sort enum value
  - Fix: `group_by.sort.type` can only be `group|value|view`, `order` is `asc|desc`
- filter syntax does not follow the spec
  - Fix: `conjunction` is `and|or`. `conditions[].operator` must be within the range listed in the table on this page. A `value` is required except for `isEmpty/isNotEmpty`

## Pitfalls

- **Choose one of `count_all` and `series`** — the two cannot be used together
- **The `value` type of filter varies by field** — string for text/single select, number for numbers, millisecond timestamp for dates, string[] allowed for multi select/user, boolean for checkbox. `isEmpty`/`isNotEmpty` need no value
- **The `data_config` structure varies by `type`** — fields differ per component type, so always check the fields for the type before creating
- **Tables use name, not ID** — `table_name` corresponds to the table name (e.g. “Orders”), not `table_id`
