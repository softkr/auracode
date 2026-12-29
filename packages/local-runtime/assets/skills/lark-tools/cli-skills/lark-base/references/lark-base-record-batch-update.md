# base +record-batch-update (batch update)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates records in batch (applies the same `patch` to a whole `record_id_list`).

## Recommended command

```bash
lark-cli base +record-batch-update \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"record_id_list":["recXXX"],"patch":{"field_id_or_name":"value"}}'
```

```bash
lark-cli base +record-batch-update \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json @batch-update.json
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--json <body>` | Yes | Batch-update request body; must be a JSON object. Supports passing a JSON string directly, or reading from a file with `@<file_path>` |

## Required reading before generating `patch`

- First read [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) and build the values of `patch` according to field type to avoid type mismatches.

## API input parameter details

**HTTP method and path:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/batch_update
```

## `--json` structure

Object form: `{"record_id_list":[...],"patch":{...}}`.

| Field | Type | Required | Description |
|------|------|------|------|
| `record_id_list` | `string[]` | Yes | List of record IDs to update (at most 200 per call) |
| `patch` | `object` | Yes | A single field-update object, applied to every record in `record_id_list` |

## Return highlights

The return structure is as follows (`update` can be aligned with the single-row field object structure of `+record-list`):

| Field | Type | Description |
|------|------|------|
| `record_id_list` | `string[]` | List of record IDs updated this time |
| `update` | `object` | Result of the field update applied this time; may be an empty object |
| `ignored_fields` | `{id,name,reason}[]` | Optional; information about ignored fields |

## Pitfalls

- ⚠️ `--json` must be an object.
- ⚠️ This endpoint is a “same-value batch update”: the same `patch` is applied to every record in `record_id_list` within one request.
- ⚠️ `record_id_list` holds at most 200 entries; more than that is rejected by endpoint validation.
- ⚠️ The command does not convert field/row mappings automatically; it sends exactly what you pass.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
