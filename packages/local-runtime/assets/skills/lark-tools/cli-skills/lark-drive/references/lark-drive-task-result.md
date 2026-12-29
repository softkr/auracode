
# drive +task_result

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Queries the result of an asynchronous task. This shortcut gathers result queries for several asynchronous tasks, such as import, export, folder move/delete and moving a Wiki node / document into Wiki, into one interface for easy calling.

> [!IMPORTANT]
> In the `import` scenario, if `--as bot` is used and this query **has already received the final online document target** (`ready=true` with the final `token` / `url` returned), the CLI **again attempts to automatically grant the current CLI user `full_access` (manage permission) on the resource**.
>
> In that case a `permission_grant` field is additionally returned in the result and states the authorization result explicitly:
> - `status = granted`: the current CLI user has received manage permission on the import result
> - `status = skipped`: no usable current-user `open_id` exists locally, or the final result has no online document target to authorize, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent grant permission to the current user with app identity (bot)
> - `status = failed`: the import result is ready, but automatically authorizing the user failed. The failure reason is included, along with a suggestion to retry later or keep handling the document with the bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Commands

```bash
# Query the result of an import task
lark-cli drive +task_result \
  --scenario import \
  --ticket <IMPORT_TICKET>

# Query the result of an export task
lark-cli drive +task_result \
  --scenario export \
  --ticket <EXPORT_TICKET> \
  --file-token <SOURCE_DOC_TOKEN>

# Query the status of a folder move/delete task
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>

# Query the result of a Wiki move task (resume after an asynchronous timeout of wiki +move)
lark-cli drive +task_result \
  --scenario wiki_move \
  --task-id <TASK_ID>
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--scenario` | Yes | Task scenario. Allowed values: `import` (import task), `export` (export task), `task_check` (folder move/delete task), `wiki_move` (Wiki move task) |
| `--ticket` | Conditionally required | Asynchronous task ticket. **Required in the import/export scenarios** |
| `--task-id` | Conditionally required | Asynchronous task ID. **Required in the task_check / wiki_move scenarios** |
| `--file-token` | Conditionally required | Source document token of the export task. **Required in the export scenario** |

## Scenarios

| Scenario | Description | Required parameters |
|------|------|----------|
| `import` | Document import task (for example importing a local file as a cloud document) | `--ticket` |
| `export` | Document export task (for example exporting a cloud document as PDF/Word) | `--ticket`, `--file-token` |
| `task_check` | Folder move/delete task | `--task-id` |
| `wiki_move` | Wiki move task (the docs-to-wiki asynchronous flow of `wiki +move`; used to resume after a timeout) | `--task-id` |

## Return results

### Return of the Import scenario

```json
{
  "scenario": "import",
  "ticket": "<IMPORT_TICKET>",
  "type": "sheet",
  "ready": true,
  "failed": false,
  "job_status": 0,
  "job_status_label": "success",
  "job_error_msg": "success",
  "token": "<IMPORTED_DOC_TOKEN>",
  "url": "https://example.feishu.cn/sheets/<IMPORTED_DOC_TOKEN>",
  "extra": ["2000"],
  "permission_grant": {
    "status": "granted",
    "perm": "full_access",
    "member_type": "openid",
    "user_open_id": "<CURRENT_USER_OPEN_ID>",
    "message": "Granted the current CLI user full_access (可管理权限) on the new spreadsheet."
  }
}
```

**Field descriptions:**
- `ready`: whether the import has completed so that `token` / `url` can be used right away
- `failed`: whether it has already failed
- `job_status`: raw status code returned by the server
- `job_status_label`: readable status label. Example: `success` / `processing`
- `token`: document token after import
- `url`: document link after import
- `permission_grant`: returned only with `--as bot` when this query has already received the final online document target; reports whether manage permission was automatically granted to the current CLI user. While still `ready=false`, this field is not returned

### Return of the Export scenario

```json
{
  "scenario": "export",
  "ticket": "<EXPORT_TICKET>",
  "ready": true,
  "failed": false,
  "file_extension": "pdf",
  "type": "doc",
  "file_name": "docName",
  "file_token": "<EXPORTED_FILE_TOKEN>",
  "file_size": 34356,
  "job_error_msg": "success",
  "job_status": 0,
  "job_status_label": "success"
}
```

**Field descriptions:**
- `ready`: whether the export has completed so that `file_token` can be used right away
- `failed`: whether it has already failed
- `job_status`: raw status code returned by the server
- `job_status_label`: readable status label. Example: `success` / `processing`
- `file_token`: token of the exported file, used for downloading
- `file_extension`: extension of the exported file
- `file_size`: size of the exported file (bytes)

### Return of the Task_check scenario

```json
{
  "scenario": "task_check",
  "task_id": "<TASK_ID>",
  "status": "success",
  "ready": true,
  "failed": false
}
```

**Field descriptions:**
- `status`: task status. `success`=succeeded, `failed`=failed, `pending`=in progress
- `ready`: whether it has completed
- `failed`: whether it has already failed

### Return of the Wiki_move scenario

```json
{
  "scenario": "wiki_move",
  "task_id": "<TASK_ID>",
  "ready": true,
  "failed": false,
  "status": 0,
  "status_msg": "success",
  "wiki_token": "wikcnXXX",
  "node_token": "wikcnXXX",
  "space_id": "<TARGET_SPACE_ID>",
  "obj_token": "<OBJ_TOKEN>",
  "obj_type": "docx",
  "parent_node_token": "",
  "node_type": "origin",
  "origin_node_token": "",
  "title": "Project plan",
  "has_child": false,
  "node": {
    "space_id": "<TARGET_SPACE_ID>",
    "node_token": "wikcnXXX",
    "obj_token": "<OBJ_TOKEN>",
    "obj_type": "docx",
    "parent_node_token": "",
    "node_type": "origin",
    "origin_node_token": "",
    "title": "Project plan",
    "has_child": false
  },
  "move_results": [
    {
      "status": 0,
      "status_msg": "success",
      "node": { "...": "same as above" }
    }
  ]
}
```

**Field descriptions:**
- `ready`: `true` if every `move_results[].status` is `0`
- `failed`: `true` if any `move_results[].status` is less than `0`
- `status` / `status_msg`: status code / label of the first move_result (falls back to `1` / `processing` if there are no results)
- `wiki_token` / `node_token`: target node token after moving into Wiki (if the first result has `node.node_token`, it is copied to the top level so that later scripts can use it easily)
- `space_id`, `obj_token`, `obj_type`, `title` and so on: the first `move_results[0].node` is flattened to the top level so that they can be referenced directly
- `move_results`: keeps the full list (for cases where one task moves several documents)

## Usage scenarios

### Using with +import

```bash
# 1. Create the import task
lark-cli drive +import --file ./data.xlsx --type sheet
# If the task finishes quickly: token / url are returned directly
# If the built-in polling times out: ready=false, ticket and next_command are returned

# 2. Poll the import result
lark-cli drive +task_result --scenario import --ticket <IMPORT_TICKET>
# If this returns ready=true and --as bot was used, the result also includes permission_grant
```

### Using with +move

```bash
# 1. Move a folder (asynchronous operation)
lark-cli drive +move --file-token <FOLDER_TOKEN> --type folder --folder-token <TARGET_FOLDER_TOKEN>
# If it completes within the polling window: ready=true is returned directly
# If it is not complete when the built-in polling ends: ready=false, task_id and next_command are returned

# 2. Poll the move result
lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>
```

### Using with wiki +move

```bash
# 1. Move a Drive document into Wiki (an asynchronous task may return a task_id)
lark-cli wiki +move --obj-type docx --obj-token <DOC_TOKEN> --target-space-id <TARGET_SPACE_ID>
# If it completes within the built-in polling window: ready=true and wiki_token are returned directly
# If it is not complete when the polling window ends: ready=false, task_id, timed_out=true and next_command are returned

# 2. Resume querying the Wiki move result (next_command is the command just below)
lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID> --as user
```

> **Keep the identity consistent**: the `--as` of the resume command must be the same as in the original `wiki +move` call. The `next_command` of `wiki +move` already includes the correct `--as` automatically.

### Using with +export

```bash
# 1. Start the export
lark-cli drive +export --token <SOURCE_DOC_TOKEN> --doc-type docx --file-extension pdf
# If it completes within the polling window: the local file is downloaded directly
# If it is not complete when the built-in polling ends: ready=false, ticket and next_command are returned

# 2. Keep querying the export result
lark-cli drive +task_result --scenario export --ticket <EXPORT_TICKET> --file-token <SOURCE_DOC_TOKEN>

# 3. Download after obtaining the file_token
lark-cli drive +export-download --file-token <EXPORTED_FILE_TOKEN>
```

## Permission requirements

| Scenario | Required scope |
|------|-----------|
| import | `drive:drive.metadata:readonly` |
| export | `drive:drive.metadata:readonly` |
| task_check | `drive:drive.metadata:readonly` |
| wiki_move | `wiki:space:read` |

> [!NOTE]
> In the `import` scenario with `--as bot`, once the task is finally ready, one more attempt at collaborator authorization may be made. If `permission_grant.status = failed`, check from the failure information whether the app has the permission to authorize collaborators on the document.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
