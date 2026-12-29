
# base +data-query

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Runs aggregate queries (grouping, filtering, sorting, aggregate calculation) on Base data with a JSON DSL of the following syntax:

## Limitations

- **Permission requirement**: the caller must be an administrator of the target Base in order to have **FA (Full Access / full access permission)** on the target Base; otherwise a permission error is returned
- **Supported field types** (allowlist; only the following types can be used in dimensions / measures / filters / sort):
  Text, email, barcode, number, progress, currency, rating, single select, multi select, date, checkbox, user, hyperlink
- **Unsupported field types**: formula, lookup reference, attachment, duration, stage, created time, modified time, creator, modifier, group, phone number, auto number, geolocation, link, two-way link — they cannot be used in dimensions / measures / filters / sort, and using them returns a validation error

## Recommended command

```bash
# Count by field group
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableId": "tblxxxxxxxx"}},
    "dimensions": [{"field_name": "City", "alias": "dim_city"}],
    "measures": [{"field_name": "City", "aggregation": "count", "alias": "count"}],
    "shaper": {"format": "flat"}
  }'

# Filter conditions + sorting + row limit
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableId": "tblxxxxxxxx"}},
    "dimensions": [{"field_name": "City", "alias": "dim_city"}],
    "measures": [{"field_name": "Amount", "aggregation": "sum", "alias": "total_amount"}],
    "filters": {
      "type": 1,
      "conjunction": "and",
      "conditions": [{"field_name": "City", "operator": "isNot", "value": [""]}]
    },
    "sort": [{"field_name": "total_amount", "order": "desc"}],
    "pagination": {"limit": 100},
    "shaper": {"format": "flat"}
  }'

# Use tableName (table name) instead of tableId
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableName": "Sales data"}},
    "measures": [{"field_name": "Amount", "aggregation": "sum", "alias": "total"}],
    "shaper": {"format": "flat"}
  }'
```

## Parameters

| Parameter                | Required | Description |
|------------------------|------|------|
| `--base-token <token>` | Yes | Base App Token(base_token) |
| `--dsl <json>`         | Yes | LiteQuery Protocol JSON DSL query |

## How to extract parameters from a link

Users usually provide a URL like this:

```
https://example.feishu.cn/base/<app_token>?table=<table_id>
```

- `--base-token`: the string after `/base/`
- `tableId` in the DSL: the value after `table=`

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/data/query
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Base App Token |

**Request Body — DSL structure:**

| Field | Type | Required | Description |
|------|------|------|------|
| `datasource` | object | Yes | Data source, includes `type` (fixed `"table"`) and a `table` object |
| `datasource.table.tableId` | string | One of | Target table ID |
| `datasource.table.tableName` | string | One of | Target table name |
| `dimensions` | Dimension[] | No* | Grouping dimension fields (GROUP BY) |
| `measures` | Measure[] | No* | Aggregate measure fields |
| `filters` | FilterGroup | No | Filter conditions (WHERE) |
| `sort` | Sort[] | No | Sorting rules |
| `pagination` | object | No | Limits the number of returned rows, `{limit: N}`, maximum 5000 |
| `shaper` | object | No | Result format, fixed `{format: "flat"}` |

> \* At least one of `dimensions` and `measures` must be filled in.

**Dimension fields:**

| Field | Type | Required | Description |
|------|------|------|------|
| `field_name` | string | Yes | Field name |
| `alias` | string | No | Output column alias, must be globally unique |

**Measure fields:**

| Field | Type | Required | Description |
|------|------|------|------|
| `field_name` | string | Yes | Field name |
| `aggregation` | string | Yes | Aggregate function: `sum`, `avg`, `min`, `max`, `count`, `count_all`, `distinct_count` |
| `alias` | string | No | Output column alias, must be globally unique |

**Applicable field types per aggregate function:**

| Aggregate function | Applicable field types |
|----------|-------------|
| `sum` / `avg` | Number, progress, currency, rating (excluding checkbox) |
| `min` / `max` | Number, progress, currency, rating, date |
| `count` | All allowlisted types, counts non-empty values |
| `count_all` | All allowlisted types, counts all rows |
| `distinct_count` | All allowlisted types |

**FilterGroup：**

```json
{
  "filters": {
    "type": 1,
    "conjunction": "and",
    "conditions": [
      {"field_name": "City", "operator": "is", "value": ["Beijing"]}
    ]
  }
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `type` | int | Yes | Always enter `1` |
| `conjunction` | string | No | Condition combining logic: `"and"` or `"or"`, default `"and"` |
| `conditions` | Condition[] | No | Condition list |

**Condition：**

| Field | Type | Required | Description |
|------|------|------|------|
| `field_name` | string | Yes | Field name (must exactly match the field name in the table) |
| `operator` | string | Yes | Operator (see the operator table below) |
| `value` | string[] | Yes | Array of condition values. For `isEmpty`/`isNotEmpty` you **must** pass an empty array `[]` |

**Operators:**

| Operator | Description |
|--------|------|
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

> For the field types each operator applies to, see “Filter value format details by field type” below.

**Filter value format details by field type:**

*Text / email / barcode*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` / `contains` / `doesNotContain` | `["text content"]` | Exactly 1 | `["Hello"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

*Number / currency*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["numeric string"]` | Exactly 1 | `["23.4"]`, `["-100"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

> value must be the string form of a valid number.

*Progress*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["decimal string"]` | Exactly 1 | `["0.34"]` (= 34%) |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

> **Express percentages as decimals**: `["0.34"]` is 34%, not `["34"]`.

*Rating*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["numeric string"]` | Exactly 1 | `["4"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

*Single select / multi select*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` | `["option name"]` | **Exactly 1** | `["OptionA"]` |
| `contains` / `doesNotContain` | `["OptionA", "OptionB"]` | Multiple allowed | `["OptionA", "OptionB"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

*User*

| Operator | value format | Number of elements | Example                 |
|--------|-----------|---------|------------------------|
| `is` / `isNot` | `["userID"]` | **Exactly 1** | `["ou_aaa"]`           |
| `contains` / `doesNotContain` | `["userID1", "userID2"]` | Multiple allowed | `["ou_aaa", "ou_bbb"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]`                   |

> User IDs use `open_id` (`ou_` prefix), and the interface layer converts IDs automatically.

*Hyperlink*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` / `isNot` / `contains` / `doesNotContain` | `["link display name"]` | Exactly 1 | `["Click to view"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0 | `[]` |

> **Filter by the display name**, not by the URL itself.

*Checkbox*

| Operator | value format | Number of elements | Example |
|--------|-----------|---------|------|
| `is` | `["true"]` or `["false"]` | Exactly 1 | `["true"]` |

> Only the `is` operator is supported; other operators are not supported.

*Date*

Date fields support only five operators: `is`, `isEmpty`, `isNotEmpty`, `isGreater`, `isLess`.

value uses a predefined keyword mechanism, with the first element being the string constant name:

| Keyword | Description | value format | Supported operators |
|--------|------|-----------|-------------|
| `ExactDate` | Exact date | `["ExactDate", "1773187200000"]` (millisecond timestamp) | `is`, `isGreater`, `isLess` |
| `Today` | Today | `["Today"]` | `is`, `isGreater`, `isLess` |
| `Tomorrow` | Tomorrow | `["Tomorrow"]` | `is`, `isGreater`, `isLess` |
| `Yesterday` | Yesterday | `["Yesterday"]` | `is`, `isGreater`, `isLess` |
| `CurrentWeek` | This week | `["CurrentWeek"]` | `is` only |
| `LastWeek` | Last week | `["LastWeek"]` | `is` only |
| `CurrentMonth` | This month | `["CurrentMonth"]` | `is` only |
| `LastMonth` | Last month | `["LastMonth"]` | `is` only |
| `TheLastWeek` | Past 7 days | `["TheLastWeek"]` | `is` only |
| `TheNextWeek` | Next 7 days | `["TheNextWeek"]` | `is` only |
| `TheLastMonth` | Past 30 days | `["TheLastMonth"]` | `is` only |
| `TheNextMonth` | Next 30 days | `["TheNextMonth"]` | `is` only |

> - **ExactDate time zone behavior**: in actual filtering, a millisecond timestamp is converted to **00:00 of that day in the document time zone**. Note that in cross-time-zone situations the date may be off by one day.
> - **Range keywords** (`CurrentWeek`, `LastWeek`, `CurrentMonth`, `LastMonth`, `TheLastWeek`, `TheNextWeek`, `TheLastMonth`, `TheNextMonth`) support only the `is` operator.
> - **Keywords are case-sensitive**: `ExactDate`, `Today`, `CurrentWeek` and the like start with a capital letter, and wrong letter case fails validation.

**Sort fields:**

| Field | Type | Required | Description |
|------|------|------|------|
| `field_name` | string | Yes | Field name or alias |
| `order` | string | No | `"asc"` (default) or `"desc"` |

**Pagination fields:**

| Field | Type | Required | Description |
|------|------|------|------|
| `limit` | int | No | Upper bound on the number of returned records, must be a positive integer, maximum 5000. If omitted, the system default is used. offset is not supported |

**Shaper fields:**

| Field | Type | Required | Description |
|------|------|------|------|
| `format` | string | Yes | Fixed to `"flat"`, meaning a flattened array of objects is returned |

## API output parameter details

**On success:**

```json
{"code": 0, "data": {"main_data": [{"dim_city": {"value": "Beijing"}, "total_amount": {"value": 12345.00}}, ...]}, "msg": ""}
```

**On failure:**

```json
{"code": 800004006, "data": {"error": {"code": 800004006, ...}}, "msg": "DSL validation failed"}
```

**Response fields:**

| Field | Type | Description |
|------|------|------|
| `code` | int | Status code, 0 means success |
| `msg` | string | Error message |
| `data.main_data` | []object | Array of query results, each element is one row of data |
| `data.error` | object | Error details on failure |

The field values of each row are held in a CellValue:

```json
{
  "dim_city": {
    "value": "Beijing"
  },
  "total_amount": {
    "value": 12345.00
  }
}
```

- `value`: display value (user name, option name, formatted date, etc.)

## Return value

On success, the command outputs the contents of the `data` field:

```json
{
  "main_data": [
    {
      "dim_city": {"value": "Direct-operated"},
      "measure_count": {"value": 1}
    },
    {
      "dim_city": {"value": "Franchise"},
      "measure_count": {"value": 2}
    }
  ]
}
```

## Workflow

1. Confirm the base-token and table-id
2. **Query the table structure first**: run `lark-cli base app.table.fields list --params '{"app_token":"<token>","table_id":"<id>"}'`
3. From the returned field list:
   - Get field_name (the field name used in the DSL)
   - Select only field types on the whitelist (see the "Limits" section) and exclude unsupported fields such as formulas, lookups and attachments
4. Build the DSL JSON from the field information
5. Run +data-query
6. Interpret the result:
   - Results are in the `data.main_data` array, one element per row
   - The keys of each row object are the `alias` values specified in the DSL; when no alias is specified, the key is an auto-generated column name
   - Each value is a CellValue object whose actual value is in the `value` field, e.g. `{"value": "Beijing"}` or `{"value": 12345.00}`
   - On failure, the result is in `data.error`, with a specific error code and message

## Pitfalls

- ⚠️ **You MUST query the table structure first**: `field_name` in the DSL must exactly match the field name in the table (case-sensitive) and cannot be guessed. Get the real field names with `base app.table.fields list` first
- ⚠️ **FA permission required**: the caller must be an administrator of the target Base to have **FA (Full Access)** on it; otherwise a permission error is returned
- ⚠️ **alias does not support Chinese**: aliases in dimensions and measures must be in English (e.g. `dim_city`, `total_amount`); a Chinese alias causes an error
- ⚠️ **The API path is `base/v3`**: the path of this endpoint is `/open-apis/base/v3/bases/:base_token/data/query`, not `bitable/v1`. The two are completely different, and using the wrong version returns `[2200] Internal Error`
- ⚠️ **Provide at least one of `dimensions` and `measures`**: leaving both empty returns a DSL validation error
- ⚠️ **`shaper` must be `{"format": "flat"}`**: omitting it or passing another value gives an unpredictable result format, so always specify it explicitly
- ⚠️ **Table identifier `tableId` vs `tableName`**: datasource takes either `tableId` (e.g. `tblXXX`) or `tableName` (the user-defined display name of the table); use one of the two and do not mix them
- ⚠️ **`pagination.limit` is at most 5000**: exceeding it raises an error; offset is not supported, only limit
- ⚠️ **All aliases must be globally unique**: aliases must not collide between dimensions and measures either

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — value format specification for shortcut fields
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut field types and JSON structure
