
# drive +delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes a file or folder in Drive. Deleted resources go to the recycle bin.

> [!CAUTION]
> This is a **high-risk write operation**. The CLI layer requires `--yes` to be passed explicitly. If the user has already explicitly asked for deletion and the target is clear, run it directly with `--yes`.

## Commands

```bash
# Delete a regular file
lark-cli drive +delete \
  --file-token <FILE_TOKEN> \
  --type file \
  --yes

# Delete an online document
lark-cli drive +delete \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --yes

# Delete a folder (asynchronous operation; the task status is automatically polled a limited number of times)
lark-cli drive +delete \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --yes
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--file-token` | Yes | Token of the file or folder to delete |
| `--type` | Yes | File type. Allowed values: `file`, `docx`, `bitable`, `doc`, `sheet`, `mindnote`, `folder`, `shortcut`, `slides` |
| `--yes` | Yes | Confirms execution of the high-risk delete operation |

## Behavior

- **Deleting a regular file**: synchronous; on success it returns `deleted=true` immediately
- **Deleting a folder**: asynchronous; the API returns a `task_id`. The shortcut first polls a limited number of times, and if the task completes within the polling window it returns a success result directly
- **A polling timeout is not a failure**: folder deletion polls at most 30 times at 2-second intervals. If the task is still not complete when polling ends, it returns `task_id`, `status`, `ready=false`, `timed_out=true` and `next_command`
- **Continuing to query**: when you see `next_command`, continue with `lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>`
- **Status values**: the server status of `task_check` is usually `success`, `fail` or `process`

## Recommended way to resume

```bash
# Step 1: delete the folder directly first
lark-cli drive +delete \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --yes

# If ready=false / timed_out=true is returned, keep querying
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>
```

## Limitations

- This shortcut supports only Drive files or folders, not wiki documents
- This API does not support concurrent calls
- The call rate limit is 5 QPS and 10000 per day

## Permission requirements

- To delete a file, the calling identity must satisfy one of the following:
- Is the file owner and has edit permission on the parent folder containing the file
- Is not the file owner, but has owner or full access permission on that parent folder

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
