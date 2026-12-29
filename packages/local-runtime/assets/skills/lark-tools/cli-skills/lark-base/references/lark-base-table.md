# base table shortcuts

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Index of table commands.

## Command navigation

| Document | Command | Description |
|------|------|------|
| [lark-base-table-list.md](lark-base-table-list.md) | `+table-list` | List tables page by page |
| [lark-base-table-get.md](lark-base-table-get.md) | `+table-get` | Get the overview, fields and views of a single table |
| [lark-base-table-create.md](lark-base-table-create.md) | `+table-create` | Create a table, optionally with fields / views |
| [lark-base-table-update.md](lark-base-table-update.md) | `+table-update` | Rename a table |
| [lark-base-table-delete.md](lark-base-table-delete.md) | `+table-delete` | Delete a table |

## Notes

- This overview page serves only as a directory. Before calling any table command, you MUST first read the document of that command (this page gives no calling details).
- All `+xxx-list` calls must be run serially; when running several list requests in batch, run them only serially.
