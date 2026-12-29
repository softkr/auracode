# base record shortcuts

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Index of record commands.

## Command navigation

| Document | Command | Description |
|------|------|------|
| [lark-base-record-search.md](lark-base-record-search.md) | `+record-search` | Search records by keyword and field scope |
| [lark-base-record-list.md](lark-base-record-list.md) | `+record-list` | List records page by page |
| [lark-base-record-get.md](lark-base-record-get.md) | `+record-get` | Get a single record |
| [lark-base-record-upsert.md](lark-base-record-upsert.md) | `+record-upsert` | Create or update a record |
| [lark-base-record-batch-create.md](lark-base-record-batch-create.md) | `+record-batch-create` | Create records in batch by `fields/rows` |
| [lark-base-record-batch-update.md](lark-base-record-batch-update.md) | `+record-batch-update` | Update records in batch |
| [lark-base-record-upload-attachment.md](lark-base-record-upload-attachment.md) | `+record-upload-attachment` | Upload a local file to an attachment field and update the record |
| [`../../lark-doc/references/lark-doc-media-download.md`](../../lark-doc/references/lark-doc-media-download.md) | `lark-cli docs +media-download` | Download a Base attachment locally (the attachment `file_token` comes from the attachment field in `+record-get`) |
| [lark-base-record-delete.md](lark-base-record-delete.md) | `+record-delete` | Delete a record |

## Notes

- The overview page serves only as a directory. For details of each command, see the document of that command.
- All `+xxx-list` calls must be run serially; when running several list requests in batch, run them only serially.
- `+record-list` supports passing `--field-id` repeatedly to filter fields.
- Before writing record JSON, read [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) first.
- To write a local file into an attachment field, you MUST use `+record-upload-attachment`.
- To download a file from an attachment field, use `lark-cli docs +media-download --token <file_token> --output <path>`; for usage see [`../../lark-doc/references/lark-doc-media-download.md`](../../lark-doc/references/lark-doc-media-download.md).
