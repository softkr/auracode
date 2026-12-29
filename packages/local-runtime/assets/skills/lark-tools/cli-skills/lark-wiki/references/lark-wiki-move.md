# wiki +move

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Moves an existing Wiki node within Lark Wiki, or migrates a Drive document into the Wiki. This shortcut wraps two flows into one:

- `node` mode: moves an existing Wiki node, either within the same space or across spaces
- `docs_to_wiki` mode: migrates a Drive document into the target knowledge space. It can submit a move request if needed, and automatically performs bounded polling when the task is asynchronous

When `docs_to_wiki` returns a `task_id`, the shortcut first polls for a short while. If the task does not finish within the polling window, it returns `next_command` so the caller continues by running `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>`.

## Difference from `drive +move`

- The target of `wiki +move` is a **knowledge space or Wiki parent node**, using `--target-space-id` / `--target-parent-token`
- The target of `drive +move` is a **Drive folder**, using `--folder-token`
- If the source object is already a Wiki node, you must use `wiki +move`, not `drive +move`
- Even if the source object is still a Drive document, use `wiki +move` when the user wants to "move it into the Wiki" or "put it under some Wiki page"
- If the user just wants to tidy cloud space folders and move a file/folder into another Drive folder, use `drive +move`

## Recognizing colloquial targets

- When the user says "move it to some wiki", "put it under some page", or "move it into the Wiki", treat it as a **Wiki target** and prefer `wiki +move`
- When the user says "move it to some folder" or "move it to the cloud space root directory", treat it as a **Drive folder target** and prefer `drive +move`
- When the user says "move it to my document library", "move it to my wiki", or "put it in my personal wiki", do not fall straight back to `drive +move`; first understand it as a **Wiki personal wiki target**
- An expression like "my document library" can be understood as: first query the personal wiki of the user with `my_library`, then get the actual `space_id`
- The recommended approach is to first run `lark-cli wiki spaces get --params '{"space_id":"my_library"}'` to get the actual wiki `space_id`, then use that `space_id` with `wiki +move`
- The main examples in the current `wiki +move` documentation mostly use explicit `--target-space-id` / `--target-parent-token`. If the caller has only a natural-language target, do not switch to `drive +move` just because the target is not yet clear

## Commands

```bash
# Move an existing wiki node under another parent node
lark-cli wiki +move \
  --node-token <NODE_TOKEN> \
  --target-parent-token <TARGET_PARENT_TOKEN>

# Move an existing wiki node to the root directory of another knowledge space
lark-cli wiki +move \
  --node-token <NODE_TOKEN> \
  --target-space-id <TARGET_SPACE_ID>

# Migrate a Drive document to the root directory of a knowledge space
lark-cli wiki +move \
  --obj-type docx \
  --obj-token <DOC_TOKEN> \
  --target-space-id <TARGET_SPACE_ID>

# Migrate a Drive document under a parent node; submit a request if there is currently no permission to move it directly
lark-cli wiki +move \
  --obj-type sheet \
  --obj-token <SHEET_TOKEN> \
  --target-space-id <TARGET_SPACE_ID> \
  --target-parent-token <TARGET_PARENT_TOKEN> \
  --apply

# Preview the underlying call chain
lark-cli wiki +move \
  --obj-type docx \
  --obj-token <DOC_TOKEN> \
  --target-space-id <TARGET_SPACE_ID> \
  --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--node-token` | Conditionally required | Token of the Wiki node to move. When passed, the command runs in `node` mode |
| `--source-space-id` | No | Source knowledge space ID, usable only in `node` mode. If not passed, it is resolved automatically from `--node-token` |
| `--target-space-id` | Conditionally required | Target knowledge space ID. Required in `docs_to_wiki` mode. In `node` mode, if not passed, `--target-parent-token` must be passed |
| `--target-parent-token` | No | Target parent node token. If not passed in `docs_to_wiki`, the document is moved to the root directory of the target knowledge space |
| `--obj-type` | Conditionally required | Drive document type, usable only in `docs_to_wiki` mode. Allowed values: `doc`, `sheet`, `bitable`, `mindnote`, `docx`, `file`, `slides` |
| `--obj-token` | Conditionally required | Drive document token, usable only in `docs_to_wiki` mode |
| `--apply` | No | Usable only in `docs_to_wiki` mode. Submits a move request when the current caller cannot move the document directly |

## Mode selection and validation rules

- **`node` mode**: passing `--node-token` runs it as "move an existing Wiki node"
- **`docs_to_wiki` mode**: not passing `--node-token` runs it as "migrate a Drive document into the Wiki"
- In `node` mode, `--node-token` cannot be used together with `--obj-type`, `--obj-token`, or `--apply`
- In `node` mode, `--target-parent-token` and `--target-space-id` cannot both be empty
- In `docs_to_wiki` mode, `--obj-type`, `--obj-token`, and `--target-space-id` must all be provided
- In `docs_to_wiki` mode, `--source-space-id` is not allowed; it is usable only in `node` mode

## Space resolution and consistency checks

### `node` mode

- **Source space resolution**: if `--source-space-id` is not passed, the shortcut first looks up `--node-token` with `GET /open-apis/wiki/v2/spaces/get_node` and then reads its `space_id`
- **Target parent node resolution**: if `--target-parent-token` is passed, the shortcut first resolves the `space_id` that the parent node belongs to
- **Consistency check**: if both `--target-space-id` and `--target-parent-token` are passed, the shortcut checks that they belong to the same knowledge space. On mismatch it returns a validation error immediately
- **Move to the space root directory**: passing only `--target-space-id` means moving to the root directory of that knowledge space

### `docs_to_wiki` mode

- `--target-space-id` is always required
- `--target-parent-token` is optional. If not passed, the move goes to the root directory of the target knowledge space
- The request body is automatically mapped to `obj_type`, `obj_token`, `parent_wiki_token`, `apply`

## Behavior

- **`node` mode is a synchronous operation**: on a successful request it returns the moved node information directly
- **`docs_to_wiki` may be synchronous or asynchronous**:
  - If the API returns `wiki_token` directly, the shortcut immediately returns `ready=true`
  - If the API returns `applied=true`, the shortcut returns `ready=false`, `failed=false`, `applied=true`, `status_msg="move request submitted for approval"`
  - If the API returns `task_id`, the shortcut first enters bounded polling
- **Bounded polling window**: fixed at up to `30` attempts, `2` seconds apart
- **A polling timeout is not a failure**: if the task is still processing when the polling window ends, it returns `task_id`, `status`, `status_msg`, `ready=false`, `timed_out=true`, `next_command`
- **Continuing the lookup**: when you see `next_command`, switch to `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>` and keep querying
- **Task failure is an immediate error**: if the task enters a failed state during polling, the shortcut returns an error directly and does not output a `ready=false` result
- **All polling requests failing is also an immediate error**: if the task was created but every later status query fails, the shortcut returns an error with a hint and gives the command to continue querying

## Return results

### Typical return in `node` mode

```json
{
  "mode": "node",
  "source_space_id": "space_src",
  "target_space_id": "space_dst",
  "space_id": "space_dst",
  "node_token": "wikcnode_xxx",
  "obj_token": "doccn_xxx",
  "obj_type": "docx",
  "parent_node_token": "wikcparent_xxx",
  "node_type": "origin",
  "origin_node_token": "",
  "title": "Project plan",
  "has_child": false
}
```

### `docs_to_wiki` asynchronous timeout return

```json
{
  "mode": "docs_to_wiki",
  "obj_type": "docx",
  "obj_token": "doccn_xxx",
  "target_space_id": "space_xxx",
  "target_parent_token": "wikcparent_xxx",
  "task_id": "7500000000000000001",
  "ready": false,
  "failed": false,
  "status": 1,
  "status_msg": "processing",
  "timed_out": true,
  "next_command": "lark-cli drive +task_result --scenario wiki_move --task-id 7500000000000000001"
}
```

**Output field descriptions:**

- `mode`: current execution mode, `node` or `docs_to_wiki`
- `ready`: whether the task has completed and the result can be used right away
- `failed`: whether the task has failed
- `task_id`: asynchronous task ID, returned only in asynchronous cases
- `status` / `status_msg`: main status code and readable status of the asynchronous task
- `wiki_token`: Wiki node token returned after a successful docs-to-wiki; also mirrored to `node_token`
- `space_id`, `node_token`, `obj_token`, `obj_type`, `parent_node_token`, `title`, etc.: returned when node information is fetched successfully, convenient for follow-up calls

## dry-run composition

- In `node` mode, dry-run shows a call chain of 1 to 3 steps, depending on whether the source node / target parent node need to be resolved
- In `docs_to_wiki` mode, dry-run shows two steps:
  1. `POST /open-apis/wiki/v2/spaces/{target_space_id}/nodes/move_docs_to_wiki`
  2. `GET /open-apis/wiki/v2/tasks/{task_id}?task_type=move`

## Permissions

The CLI performs a local scope pre-check before execution. The permissions currently declared by the shortcut are `wiki:node:move`, `wiki:node:read`, `wiki:space:read` (covering the move write, the node resolution read, and the asynchronous task polling read respectively). If the local token has recorded scopes and any of these permissions is missing, the command directly tells you to run `lark-cli auth login --scope ...` again.

After an asynchronous task times out, `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>` needs only the `wiki:space:read` permission.

> [!CAUTION]
> `wiki +move` is a **write operation**. Before running it, you must confirm that the user intent and the target node / target knowledge space are clear.

## See also

- [lark-wiki](../SKILL.md) -- all Wiki commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
- [drive +task_result](../../lark-drive/references/lark-drive-task-result.md) -- follow-up query command for docs-to-wiki asynchronous tasks
