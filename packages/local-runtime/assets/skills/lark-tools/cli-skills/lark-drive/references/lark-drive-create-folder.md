# drive +create-folder (create a Drive folder)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new folder in Lark Drive. This shortcut wraps the native `drive files create_folder` to suit everyday use better: `--folder-token` may be omitted, in which case the folder is created in the root directory of the caller. With `--as bot`, after successful creation the CLI attempts to automatically grant the current CLI user manage permission on the new folder.

## Commands

```bash
# Create a folder in the root directory
lark-cli drive +create-folder \
  --name "Weekly report archive"

# Create a subfolder under the specified parent folder
lark-cli drive +create-folder \
  --folder-token <PARENT_FOLDER_TOKEN> \
  --name "2026-W16"

# Preview the underlying call
lark-cli drive +create-folder \
  --folder-token <PARENT_FOLDER_TOKEN> \
  --name "Analysis materials" \
  --dry-run
```

## Return value

On success it returns a JSON object; the main fields are:

- `folder_token`: token of the new folder. It can be used directly in later commands such as `drive +move` and `drive +upload`
- `url`: link to the new folder (if the API returns it)
- `name`: folder name
- `parent_folder_token`: parent folder token. An empty string means it was created in the root directory
- `permission_grant` (optional): returned only with `--as bot`; reports whether manage permission was automatically granted to the current CLI user

> [!IMPORTANT]
> When a folder is **created with app identity (bot)**, as with `lark-cli drive +create-folder --as bot`, after successful creation the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on the folder**.
>
> When creating with app identity, the result additionally returns a `permission_grant` field that states the authorization result explicitly.
> - `status = granted`: the current CLI user has received manage permission on the folder
> - `status = skipped`: no usable current-user `open_id` exists locally, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent continue granting permission to the current user with app identity (bot)
> - `status = failed`: the folder was created, but automatically authorizing the user failed. The failure reason is included, along with a suggestion to retry later or keep handling the folder with the bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--name` | Yes | Folder name. Cannot be empty; up to 256 bytes |
| `--folder-token` | No | Parent folder token. If omitted, created in the root directory of the caller |

## Behavior

- **Creating in the root directory**: if `--folder-token` is not passed, the shortcut explicitly passes an empty string `folder_token=""` to the API so that the backend creates it with "root directory" semantics
- **Automatic bot authorization**: `permission_grant` is added to the result only with `--as bot`
- **The native API is also available**: if the user explicitly asks to call according to the underlying API fields, you can still use `lark-cli drive files create_folder`

## Recommended situations

- When the user says "create a new folder / directory in Drive", prefer `drive +create-folder`
- When the user gives a parent folder link or token and needs a directory hierarchy built under it, pass `--folder-token`
- If you later need to upload files, move files or create subdirectories, reuse the `folder_token` from the return value first

> [!CAUTION]
> `drive +create-folder` is a **write operation**; you MUST confirm the intent of the user before running it.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
