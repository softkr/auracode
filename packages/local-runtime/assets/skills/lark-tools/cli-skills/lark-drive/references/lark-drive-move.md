
# drive +move

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Moves a file or folder to another location in the Drive of the user.

## Difference from `wiki +move`

- `drive +move` handles only repositioning **inside the Drive folder tree**; the target location is given by `--folder-token`
- `wiki +move` handles the **Wiki knowledge space / page hierarchy**: it moves an existing Wiki node or moves a Drive document into Wiki
- When the user says "move it to such-and-such folder" or "move it to the root directory of My Space", you must use `drive +move`
- When the user says "move it under such-and-such Wiki / page" or "move it into Wiki / a knowledge space", you must use `wiki +move`
- When the user says "move it to My Document Library / my Wiki / personal Wiki / my_library", do not use `drive +move`; first handle it as a Wiki target
- `My Document Library` is neither the Drive root folder nor the default destination when `--folder-token` is omitted
- `drive +move` does not support wiki documents. If the target is Wiki, do not try to substitute `drive +move`

## Do not misapply to `My Document Library`

None of the following expressions **should** trigger `drive +move`:

- `Move it to My Document Library`
- `Put it in my Wiki`
- `Move it to the personal Wiki`
- `move to My Document Library`

All such targets must first go through the Wiki resolution procedure:

```bash
lark-cli wiki spaces get --params '{"space_id":"my_library"}'
```

After obtaining the actual `space_id`, use `wiki +move`. Do not treat `drive +move` as an approximation for "My Document Library" just because it allows omitting `--folder-token`.

## Commands

```bash
# Move a file to a specified folder
lark-cli drive +move \
  --file-token <FILE_TOKEN> \
  --type file \
  --folder-token <TARGET_FOLDER_TOKEN>

# Move a document to a specified folder
lark-cli drive +move \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --folder-token <TARGET_FOLDER_TOKEN>

# Move a folder (asynchronous operation; the task status is automatically polled a limited number of times)
lark-cli drive +move \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --folder-token <TARGET_FOLDER_TOKEN>

# Move to the root folder (--folder-token not specified)
lark-cli drive +move \
  --file-token <FILE_TOKEN> \
  --type file
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--file-token` | Yes | Token of the file or folder to move |
| `--type` | Yes | File type. Allowed values: `file` (regular file), `docx` (new-version document), `bitable` (Base), `doc` (old-version document), `sheet` (spreadsheet), `mindnote` (mind note), `folder` (folder), `slides` (slides) |
| `--folder-token` | No | Target folder token. If not specified, moves to the root folder |

## File types

| Type | Description |
|------|------|
| `file` | Regular file |
| `docx` | New-version cloud document |
| `doc` | Old-version cloud document |
| `sheet` | Spreadsheet |
| `bitable` | Base |
| `mindnote` | Mind note |
| `slides` | Slides |
| `folder` | Folder (moving a folder is an asynchronous operation) |

## Behavior

- **Moving a regular file**: synchronous; completes immediately
- **Moving a folder**: asynchronous; the API returns a `task_id`. The shortcut first polls a limited number of times, and if the task completes within the polling window it returns a success result directly
- **A polling timeout is not a failure**: folder moving polls at most 30 times at 2-second intervals. If the task is still not complete when polling ends, it returns `task_id`, `status`, `ready=false`, `timed_out=true` and `next_command`
- **Continuing to query**: when you see `next_command`, continue with `lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>`
- **Target folder**: if `--folder-token` is not specified, the file is moved to the root folder of the user ("My Space")
- **Do not confuse product concepts**: the "root folder / My Space" here belongs only to the Drive folder tree and differs from "My Document Library" of Wiki
- **Permission requirements**: you need manage permission on the file being moved, edit permission on the location containing it, and edit permission on the target location

## Recommended way to resume

```bash
# Step 1: move the folder directly first
lark-cli drive +move \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --folder-token <TARGET_FOLDER_TOKEN>

# If ready=false / timed_out=true is returned, keep querying
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>
```

## Limitations

- Wiki documents are not supported as files to move
- This API does not support concurrent calls
- The call rate limit is 5 QPS and 10000 per day

> [!CAUTION]
> This is a **write operation** —— you MUST confirm the intent of the user before running it.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
