# base view shortcuts

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Index of view commands.

## Command navigation

| Document | Command | Description |
|------|------|------|
| [lark-base-view-list.md](lark-base-view-list.md) | `+view-list` | List views page by page |
| [lark-base-view-get.md](lark-base-view-get.md) | `+view-get` | Get basic view information |
| [lark-base-view-create.md](lark-base-view-create.md) | `+view-create` | Create a view |
| [lark-base-view-delete.md](lark-base-view-delete.md) | `+view-delete` | Delete a view |
| [lark-base-view-rename.md](lark-base-view-rename.md) | `+view-rename` | Rename a view |
| [lark-base-view-get-filter.md](lark-base-view-get-filter.md) | `+view-get-filter` | Read the filter configuration |
| [lark-base-view-set-filter.md](lark-base-view-set-filter.md) | `+view-set-filter` | Update the filter configuration |
| [lark-base-view-get-visible-fields.md](lark-base-view-get-visible-fields.md) | `+view-get-visible-fields` | Read the visible field list |
| [lark-base-view-set-visible-fields.md](lark-base-view-set-visible-fields.md) | `+view-set-visible-fields` | Update the visible field list |
| [lark-base-view-get-group.md](lark-base-view-get-group.md) | `+view-get-group` | Read the group configuration |
| [lark-base-view-set-group.md](lark-base-view-set-group.md) | `+view-set-group` | Update the group configuration |
| [lark-base-view-get-sort.md](lark-base-view-get-sort.md) | `+view-get-sort` | Read the sort configuration |
| [lark-base-view-set-sort.md](lark-base-view-set-sort.md) | `+view-set-sort` | Update the sort configuration |
| [lark-base-view-get-timebar.md](lark-base-view-get-timebar.md) | `+view-get-timebar` | Read the timeline configuration |
| [lark-base-view-set-timebar.md](lark-base-view-set-timebar.md) | `+view-set-timebar` | Update the timeline configuration |
| [lark-base-view-get-card.md](lark-base-view-get-card.md) | `+view-get-card` | Read the card configuration |
| [lark-base-view-set-card.md](lark-base-view-set-card.md) | `+view-set-card` | Update the card configuration |

## Checks before the AI decides

First determine the view type, then choose the API capability; do not call capabilities that are not supported.

| View type | Available capabilities |
|------|------|
| `grid` | `group` `sort` `filter` |
| `kanban` | `group` `sort` `filter` `card` |
| `gallery` | `sort` `filter` `card` |
| `calendar` | `filter` `timebar` |
| `gantt` | `group` `sort` `filter` `timebar` |

## Notes

- The overview page serves only as a directory. For details of each command, see the document of that command.
- All `+xxx-list` calls must be run serially; when running several list requests in batch, run them only serially.
