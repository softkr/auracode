
# drive +upload

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Upload a local file to Lark Drive.

## Commands

```bash
# Recommended: upload in one step with the shortcut
lark-cli drive +upload --file ./report.pdf --folder-token fldbc_xxx

# Set the file name after upload
lark-cli drive +upload --file ./report.pdf --name "quarterly summary.pdf"

# Upload method that lets you create a temporary download link (media upload; suited to a later curl download)
# Note: requires a writable docx document ID (to mount the media block), and the file is at most 20MB
lark-cli drive +upload --as-media --doc docx_xxx --file ./report.pdf

# After extracting tmp_download_url, you can download directly with curl
curl -L -o report.pdf "<TMP_DOWNLOAD_URL>"

# Native commands (advanced/multipart upload): pre-upload + finish upload
lark-cli drive files upload_prepare --data '{
  "file_name": "report.pdf",
  "parent_type": "explorer",
  "parent_node": "fldbc_xxx",
  "size": 1048576
}'
lark-cli drive files upload_finish --data '{
  "upload_id": "<UPLOAD_ID>",
  "block_num": 1
}'

# View the full parameter definitions
lark-cli schema drive.files.upload_prepare
```

> [!IMPORTANT]
> If the file was **uploaded with app identity (bot)**, as with `lark-cli drive +upload --as bot`, then after a successful upload the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on that file**.
>
> When uploading with app identity, the result additionally returns a `permission_grant` field that states the authorization outcome:
> - `status = granted`: the current CLI user received manage permission on the file
> - `status = skipped`: no usable current-user `open_id` exists locally, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent continue granting permission to the current user with app identity (bot)
> - `status = failed`: the file uploaded successfully, but automatically authorizing the user failed. The failure reason is included, with advice to retry later or keep handling the file with bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

Parameters (pre-upload `--data` JSON body):

| Field | Required | Description |
|------|------|------|
| `file_name` | Yes | File name |
| `parent_type` | Yes | Parent node type, e.g. `"explorer"` |
| `parent_node` | Yes | Parent node token (folder token) |
| `size` | Yes | File size (bytes) |

> [!CAUTION]
> This is a **write operation** —— you MUST confirm the intent of the user before running it.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
