# base +record-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets a single record, optionally trimming the output fields.

## Recommended command

```bash
lark-cli base +record-get \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--record-id <id>` | Yes | Record ID |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/records/:record_id
```

## Return highlights

- On success, returns the content of the endpoint `data` field directly.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
