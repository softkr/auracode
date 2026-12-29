# base field shortcuts

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Index of field-related commands.

## Command navigation

| Document | Command | Description |
|------|------|------|
| [lark-base-field-list.md](lark-base-field-list.md) | `+field-list` | List fields page by page |
| [lark-base-field-get.md](lark-base-field-get.md) | `+field-get` | Get the configuration of a single field |
| [lark-base-field-create.md](lark-base-field-create.md) | `+field-create` | Create a field |
| [lark-base-field-update.md](lark-base-field-update.md) | `+field-update` | Update a field |
| [lark-base-field-search-options.md](lark-base-field-search-options.md) | `+field-search-options` | Search candidate values of an option field |
| [lark-base-field-delete.md](lark-base-field-delete.md) | `+field-delete` | Delete a field |

## Notes

- The overview page serves only as a directory. For details of each command, see the document of that command.
- All `+xxx-list` calls must be run serially; when running several list requests in batch, run them only serially.
- Before writing field JSON, read [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) first.
