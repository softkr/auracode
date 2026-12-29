# base workflow shortcuts

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Index of workflow-related commands.

## Command navigation

| Document | Command | Description |
|------|------|------|
| [lark-base-workflow-list.md](lark-base-workflow-list.md) | `+workflow-list` | List all automation workflows in a Base |
| [lark-base-workflow-get.md](lark-base-workflow-get.md) | `+workflow-get` | Get the details and complete structure of a single workflow |
| [lark-base-workflow-create.md](lark-base-workflow-create.md) | `+workflow-create` | Create a new automation workflow |
| [lark-base-workflow-update.md](lark-base-workflow-update.md) | `+workflow-update` | Fully replace the definition of an existing workflow |
| [lark-base-workflow-enable.md](lark-base-workflow-enable.md) | `+workflow-enable` | Enable an automation workflow |
| [lark-base-workflow-disable.md](lark-base-workflow-disable.md) | `+workflow-disable` | Disable an automation workflow |
| [lark-base-workflow-schema.md](lark-base-workflow-schema.md) | (data structure reference) | Structure specification for creating and updating Workflows |

## Notes

- The overview page serves only as a directory. For details of each command, see the document of that command.
- **Prerequisites before configuring**: before creating or updating a workflow, you will most likely need the real IDs and other information of tables (table) or fields (field) to use as workflow node parameters. It is recommended to consult the [table command index](lark-base-table.md) or the [field command index](lark-base-field.md) first, as needed, to get the structure.
- **Schema structure is required reading**: before creating or updating a workflow, you must read [lark-base-workflow-schema.md](lark-base-workflow-schema.md) carefully to understand the specific structure of each trigger and node component.
