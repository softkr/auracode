# base +record-batch-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates records in batch.

## Applicable scenarios (important)

- Suited to bulk-creation writes, such as importing CSV / Excel or writing new data from an external system in one go.
- When the input is long tabular or long text data, first do field mapping and type normalization per [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md), then assemble `fields + rows` and write with this command.

## Recommended command

```bash
lark-cli base +record-batch-create \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"fields":["Title","Status"],"rows":[["Task A","Open"],["Task B","Done"]]}'
```

```bash
lark-cli base +record-batch-create \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json @batch-create.json
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--json <body>` | Yes | Batch-create request body; must be a JSON object. Supports passing a JSON string directly, or reading from a file with `@<file_path>` |

## API input parameter details

**HTTP method and path:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/batch_create
```

## `--json` structure

Object form: `{"fields":[...],"rows":[...]}`.

| Field | Type | Required | Description |
|------|------|------|------|
| `fields` | `string[]` | Yes | Array of field IDs or field names |
| `rows` | `any[][]` | Yes | Two-dimensional array; each row gives values in the same order as `fields`. At most 200 rows per call |

## Return highlights

`data` is a two-dimensional array of multiple rows, with the same structure as the multi-row data returned by `+record-list` (aligned to the column order of `fields`).

| Field | Type | Description |
|------|------|------|
| `fields` | `string[]` | Array of returned field names |
| `field_id_list` | `string[]` | Array of returned field IDs |
| `record_id_list` | `string[]` | List of newly created record IDs |
| `data` | `any[][]` | Multi-row data aligned with `fields` |
| `ignored_fields` | `array` | Optional; information about ignored fields |

## Pitfalls

- ⚠️ `--json` must be an object.
- ⚠️ Before writing `rows` you MUST read [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) and fill values according to field type; do not guess the value structure from natural language.
- ⚠️ The column order of `fields` and `rows` must correspond one to one.
- ⚠️ Empty cells can be filled explicitly with `null`.
- ⚠️ At most 200 rows per call; beyond that, write in batches.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — record value format specification
