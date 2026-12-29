
# drive +create-shortcut

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a shortcut to an existing Drive file in the target folder.

## Commands

```bash
# Create a shortcut to a regular file
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <FILE_TOKEN> \
  --type file

# Create a shortcut to a new-version document
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <DOCX_TOKEN> \
  --type docx

# Create a shortcut to a spreadsheet
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <SHEET_TOKEN> \
  --type sheet

# Only preview the request to be sent, without actually executing it
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--folder-token` | Yes | Target parent folder token |
| `--file-token` | Yes | Source file token, i.e. the original file being referenced |
| `--type` | Yes | Source file type. Recommended values: `file`, `docx`, `doc`, `sheet`, `bitable`, `mindnote`, `slides` |

## Input rules

- The minimum input of this shortcut is `--folder-token` + `--file-token` + `--type`
- The CLI layer assembles `--file-token` and `--type` into the `refer_entity` that the underlying API requires
- `--file-token` MUST be a Drive file token; do not pass a wiki node token directly
- If the source is a `/wiki/...` link, you MUST first obtain the actual `obj_token` with the wiki resolution procedure of [`lark-drive`](../SKILL.md), then create the shortcut
- The target location MUST be a Drive folder. This shortcut does not "copy the file content"; it "hangs a reference entry in another folder"

## Types

| Type | Description |
|------|------|
| `file` | Regular file |
| `docx` | New-version cloud document |
| `doc` | Old-version cloud document |
| `sheet` | Spreadsheet |
| `bitable` | Base |
| `mindnote` | Mind note |
| `slides` | Slides |

## Behavior

- On success it calls `POST /open-apis/drive/v1/files/create_shortcut`
- This shortcut inherits the common capabilities and can be used with `--as user|bot|auto`, `--format`, `--jq` and `--dry-run`
- `--dry-run` only outputs a preview of the request method, path, identity and request body; no shortcut is actually created
- This is a write operation. Before running it, confirm that both the target folder and the source file are correct

## Limitations

- This API does not support concurrent calls
- The call rate limit is 5 QPS and 10000 per day
- Creating shortcuts across tenants or across regions is not supported
- Creating shortcuts across brands is not supported
- If the number of items hung on one level of the target parent folder exceeds the limit, `1062507` is returned

## Permission requirements

- The current calling identity must be able to access the source file
- The current calling identity must have edit permission on the target folder
- Insufficient permission usually shows up as `1061004 forbidden`

## Common errors

| Error code / error message | Cause | How to handle |
|------|------|------|
| `1061002 params error` | A required parameter is missing, or the `--file-token` / `--type` combination cannot form valid source file information | Check that both `--file-token` and `--type` are present and match each other. If you passed `--folder-token` explicitly, also check that its value is valid |
| `1061003 not found` | The source file or target folder does not exist | Check again that the token is correct and that the resource has not been deleted |
| `1061004 forbidden` | No access permission on the source file, or no edit permission on the target folder | Switch to an identity with permission, or grant document / folder permission first |
| `1061005 auth failed` | The identity type or access token is incorrect | Check the identity used with `--as` and the current login state |
| `1061007 file has been delete` | The source file has been deleted | Confirm that the source file still exists, then run again |
| `1062507 parent node out of sibling num` | The number of items on one level of the target folder exceeds the upper limit | Clean up the target directory or use another parent folder |
| `1061045 resource contention occurred, please retry` | Resource contention inside the platform | Retry after a while, and do not make duplicate calls concurrently |
| `1064510 cross tenant and unit not support` | Cross-tenant or cross-region request | Change to operating within the same tenant and the same region |
| `1064511 cross brand not support` | Cross-brand request | Change to operating within the same brand environment |

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
