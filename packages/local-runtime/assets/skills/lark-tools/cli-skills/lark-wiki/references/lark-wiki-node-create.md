# wiki +node-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new node in Lark Wiki and resolves the target knowledge space automatically. This shortcut wraps the native `wiki.nodes.create` to better suit everyday use: you can specify `space_id` directly, or have the owning space looked up automatically from the parent node. Under the `user` identity, omitting both `--space-id` and `--parent-node-token` falls back automatically to the personal wiki `my_library`.

## Commands

```bash
# Create a docx node in the root directory of the personal wiki (user identity falls back to my_library by default)
lark-cli wiki +node-create \
  --title "Project plan"

# Create a docx node in the specified knowledge space
lark-cli wiki +node-create \
  --space-id <SPACE_ID> \
  --title "Project plan"

# Create a child node under the specified parent node
lark-cli wiki +node-create \
  --parent-node-token <PARENT_NODE_TOKEN> \
  --title "Iteration log"

# Explicitly create in the personal wiki (user identity only; bot does not support `--space-id my_library`)
lark-cli wiki +node-create \
  --space-id my_library \
  --title "Study notes"

# Create a shortcut node (shortcut)
lark-cli wiki +node-create \
  --parent-node-token <PARENT_NODE_TOKEN> \
  --node-type shortcut \
  --origin-node-token <ORIGIN_NODE_TOKEN> \
  --title "Shortcut to the original document"

# Create a node of a type other than docx
lark-cli wiki +node-create \
  --space-id <SPACE_ID> \
  --obj-type sheet \
  --title "Weekly report data"

# Preview the underlying call chain
lark-cli wiki +node-create \
  --title "Roadmap" \
  --dry-run
```

## Return value

On success it returns a JSON object; the main fields are:

- `resolved_space_id`: actual knowledge space ID finally used for creation
- `resolved_by`: source of the space resolution, one of `explicit_space_id`, `parent_node_token`, `my_library`
- `node_token`: token of the newly created wiki node
- `obj_token`: token of the object linked to the node
- `obj_type`: type of the object linked to the node
- `node_type`: node type
- `title`: node title
- `permission_grant` (optional): returned only with `--as bot`; reports whether manage permission was automatically granted to the current CLI user

> [!IMPORTANT]
> When a node is **created with the app identity (bot)** (e.g. `lark-cli wiki +node-create --as bot`), on successful creation the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on that wiki node**.
>
> When creating with app identity, the result additionally returns a `permission_grant` field that states the authorization result explicitly.
> - `status = granted`: the current CLI user has obtained manage permission on the wiki node
> - `status = skipped`: no usable current-user `open_id` exists locally, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent continue granting permission to the current user with app identity (bot)
> - `status = failed`: the node was created but the automatic grant to the user failed. The failure reason is included, with guidance to retry later or keep handling the node with the bot identity
>
> `permission_grant.perm = full_access` means "manage permission" was granted on the resource
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--space-id` | No | Target knowledge space ID. The `user` identity can pass the special value `my_library` to mean the personal wiki; the `bot` identity does not support this value |
| `--parent-node-token` | No | Parent wiki node token. When passed, the new node is created under that node |
| `--title` | No | Node title |
| `--node-type` | No | Node type, default `origin`. Allowed values: `origin`, `shortcut` |
| `--obj-type` | No | Object type of the node, default `docx`. Allowed values: `sheet`, `mindnote`, `bitable`, `docx`, `slides` |
| `--origin-node-token` | No | Required when `--node-type=shortcut`; the source node token that the shortcut points to |

## Space resolution rules

- **Priority**: `--space-id` > `--parent-node-token` > `my_library`
- **Explicit space**: when `--space-id` is passed, the shortcut uses that space directly. If the value is `my_library`, it is allowed only under the `user` identity, and `GET /open-apis/wiki/v2/spaces/my_library` is called first to resolve the actual `space_id`
- **Parent node inference**: when `--parent-node-token` is passed without `--space-id`, the parent node is fetched first with `GET /open-apis/wiki/v2/spaces/get_node` and its `space_id` is read
- **Personal wiki fallback**: under the `user` identity, if neither `--space-id` nor `--parent-node-token` is passed, `my_library` is resolved automatically
- **bot identity limitation**: the `bot` identity has no "personal wiki" fallback semantics and does not support explicitly passing `--space-id my_library` either. Use an actual `space_id` or `--parent-node-token`

## shortcut node rules

- With `--node-type=shortcut`, `--origin-node-token` must be provided too
- With `--node-type=origin`, `--origin-node-token` cannot be passed
- A `shortcut` node is only a shortcut entry inside the wiki; the node actually referenced is specified with `--origin-node-token`

## Consistency checks

- If both `--space-id` and `--parent-node-token` are passed, the shortcut checks that the space of the parent node matches `--space-id`
- If the spaces resolved from the two values differ, the command returns a validation error immediately and does not proceed with creation
- For `my_library`, the actual `space_id` is resolved first, even under the `user` identity, before this check is performed

## Behavior

- **Default object type**: if `--obj-type` is not passed, a `docx` node is created by default
- **Default node type**: if `--node-type` is not passed, a regular `origin` node is created by default
- **dry-run composition**:
  - Only `--title` passed: shows a two-step call, `my_library` resolution + node creation
  - Only `--parent-node-token` passed: shows a two-step call, "look up parent node -> create node"
  - When both `my_library` and a parent node are needed: shows a three-step call chain
- **bot automatic grant**: with `--as bot`, the result additionally includes `permission_grant`, which states whether manage permission on the new node was automatically granted to the current CLI user
- **Output**: on success it returns fields such as `resolved_space_id`, `resolved_by`, `node_token`, `obj_token`, `obj_type`, `node_type`, `title`, convenient for follow-up operations

## Recommended situations

- When the user says "create a new page in my wiki", prefer `lark-cli wiki +node-create --title "..."`
- If the user has already given a parent page link or `parent_node_token`, prefer passing `--parent-node-token` so the shortcut derives the space automatically
- To create a wiki shortcut, use `--node-type shortcut --origin-node-token <token>`

> [!CAUTION]
> `wiki +node-create` is a **write operation**, and you must confirm the user intent before running it.

## See also

- [lark-wiki](../SKILL.md) -- all Wiki commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
