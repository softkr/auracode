# base +record-upload-attachment

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Uploads a local file to the current Base and writes the attachment value into the attachment field of a specified record.

## Recommended command

```bash
lark-cli base +record-upload-attachment \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --field-id fld_attach \
  --file ./report.pdf

lark-cli base +record-upload-attachment \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --field-id "Attachment" \
  --file ./report.pdf \
  --name "Q1-final.pdf"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID or table name |
| `--record-id <id>` | Yes | Record ID |
| `--field-id <id_or_name>` | Yes | Attachment field ID or field name |
| `--file <path>` | Yes | Local file path, at most 2GB |
| `--name <name>` | No | File name shown when writing to the attachment field; defaults to the local file name |


## Workflow

> [!CAUTION]
> This is a write operation. If the user has clearly said to upload to a particular attachment field of a particular record, run it directly; if `record-id` or the target field is still ambiguous, confirm first.

## Pitfalls

- ⚠️ The target field must be an `attachment` field.
- ⚠️ The attachment `file_token` in a record is a Drive media token. To download it, do not use `lark-cli drive +download`; use `lark-cli docs +media-download --token <file_token> --output <path>`.

## See also

- [lark-base-record.md](lark-base-record.md) — record index page
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — record value format in detail
