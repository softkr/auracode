---
name: lark-drive
version: 1.0.0
description: "Lark Drive: manage files and folders in Drive. Upload and download files, create folders, copy/move/delete files, view file metadata, manage document comments, manage document permissions, subscribe to user comment change events, rename file titles (docx, sheet, bitable, file, folder, wiki). Also handles importing local Word/Markdown/Excel/CSV into Lark online cloud documents (docx, sheet, bitable). Use when the user needs to upload or download files, organize Drive directories, view file details, manage comments, manage document permissions, rename file titles, subscribe to user comment change events, or import a local file into a new-version document, spreadsheet or Base."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli drive --help"
---

# drive (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

> **Import routing rule:** if the user wants to import a local Excel / CSV into Base / bitable, you MUST use `lark-cli drive +import --type bitable` first. Do not switch to `lark-base` first. `lark-base` handles only the operations inside tables after the import has finished.

## Quick decisions

- If the user wants to import a local `.xlsx` / `.csv` into Base / bitable, the first step MUST use `lark-cli drive +import --type bitable`.
- If the user wants to import a local `.md` / `.docx` / `.doc` / `.txt` / `.html` as an online document, use `lark-cli drive +import --type docx`.
- If the user wants to import a local `.xlsx` / `.xls` / `.csv` as a spreadsheet, use `lark-cli drive +import --type sheet`.
- If the user wants to create a new folder in Drive, prefer `lark-cli drive +create-folder`.
- `lark-base` handles only the operations inside a Base (tables, fields, records, views) after the import has finished, so do not switch to `lark-base` early at the "local file -> Base" step.

## Renaming titles
- Use the `drive files patch` command; the title can be changed with the new_title field. The docx, sheet, bitable, file, wiki and folder types are supported

## Core concepts

### Document types and Tokens

On the Lark Open Platform, different document types have different URL formats and Token handling. Before performing document operations (adding comments, downloading files, etc.), you must first obtain the correct `file_token`.

### Document URL formats and Token handling

| URL format | Example                                                      | Token type | Handling |
|----------|---------------------------------------------------------|-----------|----------|
| `/docx/` | `https://example.larksuite.com/docx/doxcnxxxxxxxxx`    | `file_token` | Use the token in the URL path directly as `file_token` |
| `/doc/` | `https://example.larksuite.com/doc/doccnxxxxxxxxx`     | `file_token` | Use the token in the URL path directly as `file_token` |
| `/wiki/` | `https://example.larksuite.com/wiki/wikcnxxxxxxxxx`    | `wiki_token` | ⚠️ **Cannot be used directly**; you must query first to get the real `obj_token` |
| `/sheets/` | `https://example.larksuite.com/sheets/shtcnxxxxxxxxx`  | `file_token` | Use the token in the URL path directly as `file_token` |
| `/drive/folder/` | `https://example.larksuite.com/drive/folder/fldcnxxxx` | `folder_token` | Use the token in the URL path as the folder token |

### Special handling of Wiki links (key!)

Behind a wiki link (`/wiki/TOKEN`) there may be different types of documents such as cloud documents, spreadsheets, or Base. **You must not assume the token in the URL is the file_token**; you must first query the actual type and the real token.

#### Handling procedure

1. **Query node information with `wiki.spaces.get_node`**
   ```bash
   lark-cli wiki spaces get_node --params '{"token":"wiki_token"}'
   ```

2. **Extract the key information from the returned result**
   - `node.obj_type`: document type (docx/doc/sheet/bitable/slides/file/mindnote)
   - `node.obj_token`: **the real document token** (used for subsequent operations)
   - `node.title`: document title

3. **Use the API that corresponds to `obj_type`**

   | obj_type | Description | API to use |
   |----------|------|-----------|
   | `docx` | New-version cloud document | `drive file.comments.*`, `docx.*` |
   | `doc` | Old-version cloud document | `drive file.comments.*` |
   | `sheet` | Spreadsheet | `sheets.*` |
   | `bitable` | Base | `bitable.*` |
   | `slides` | Slides | `drive.*` |
   | `file` | File | `drive.*` |
   | `mindnote` | Mind map | `drive.*` |

#### Query example

```bash
# Query a wiki node
lark-cli wiki spaces get_node --params '{"token":"wiki_token"}'
```

Example of the returned result:
```json
{
  "node": {
    "obj_type": "docx",
    "obj_token": "xxxx",
    "title": "Title",
    "node_type": "origin",
    "space_id": "12345678910"
  }
}
```

### Resource relationships

```
Wiki Space (knowledge space)
└── Wiki Node (wiki node)
    ├── obj_type: docx (new-version document)
    │   └── obj_token (real document token)
    ├── obj_type: doc (old-version document)
    │   └── obj_token (real document token)
    ├── obj_type: sheet (spreadsheet)
    │   └── obj_token (real document token)
    ├── obj_type: bitable (Base)
    │   └── obj_token (real document token)
    └── obj_type: file/slides/mindnote
        └── obj_token (real document token)

Drive Folder (Drive folder)
└── File (file/document)
    └── file_token (used directly)
```

### Token requirements of common operations

| Operation | Required token | Description |
|------|-------------|------|
| Read document content | `file_token` / handled automatically by `docs +fetch` | `docs +fetch` accepts a URL directly |
| Add a partial comment (comment on a selection) | `file_token` | When `--selection-with-ellipsis` or `--block-id` is passed, `drive +add-comment` creates a partial comment. Only `docx`, and wiki URLs that ultimately resolve to `docx`, are supported |
| Add a whole-document comment | `file_token` | When `--selection-with-ellipsis` / `--block-id` are not passed, `drive +add-comment` creates a whole-document comment by default. Supports `docx`, old-version `doc` URLs, and wiki URLs that ultimately resolve to `doc`/`docx` |
| Download a file | `file_token` | Extract it directly from the file URL |
| Upload a file | `folder_token` / `wiki_node_token` | Token of the target location |
| List document comments | `file_token` | Same as adding a comment |

### Boundaries of the comment capability (critical!)

- `drive +add-comment` supports two modes.
- Whole-document comment: used by default when `--selection-with-ellipsis` / `--block-id` are not passed; `--full-comment` may also be passed explicitly. Supports `docx`, old-version `doc` URLs, and wiki URLs that ultimately resolve to `doc`/`docx`.
- Partial comment: used when `--selection-with-ellipsis` or `--block-id` is passed. Only `docx`, and wiki URLs that ultimately resolve to `docx`, are supported.
- `--content` of `drive +add-comment` must be given a `reply_elements` JSON array string. Example: `--content '[{"type":"text","text":"body"}]'`.
- If resolving the wiki does not yield `doc`/`docx`, do not use `+add-comment`.
- If you need to call the comment V2 protocol directly at a lower level, use the native API: first run `lark-cli schema drive.file.comments.create_v2`, then run `lark-cli drive file.comments create_v2 ...`. Omit `anchor` for a whole-document comment; pass `anchor.block_id` for a partial comment.

### Comment queries and counting rules (critical!)

- Use `drive file.comments list` to query document comments.
- The `items` returned by `drive file.comments list` must be understood as a list of "comment cards". Each `item` corresponds to one comment card shown on the screen of the user, not to a flattened list of interaction messages.
- In server semantics, creating the first comment also creates the first reply of that card. The actual body is therefore held by each `item.reply_list.replies`, and the first reply in it is, from the point of view of the user, the "comment itself" of the card.
- If the user wants to count "the number of comments" or "the number of comment cards", count the length of `items`. For a full count, sum the lengths of `items` returned by all comment pages.
- If the user wants to count "the number of replies", then from the point of view of the user the first comment of each comment card must be excluded, so the figure is the sum of the lengths of all `item.reply_list.replies` minus the length of `items`.
- If the user wants to count "the total number of interactions", sum the lengths of all `item.reply_list.replies`. This figure includes the first comment of each comment card.
- If some `item.has_more=true`, that comment card has more replies that are not included in the current response. In that case keep calling `drive file.comment.replys list` until you have fetched them all, and only then compute the total reply count / total interaction count.

### Business characteristics of comments and guidance (critical!)

#### Comment sorting guidance
- A document usually has several comments, and comments are ordered by `create_time` (creation time).
- **Important**: sort by `create_time` only when the user explicitly mentions "latest comment", "last comment" or "oldest comment":
  - **You MUST fetch all comments first (handle pagination and fetch all the data to the end)**; do not fetch just one page and sort it
  - "Latest comment" / "last comment": sort by `create_time` descending and take the first
  - "Oldest comment": sort by `create_time` ascending and take the first
- If the user says only "the first comment", simply use the first one returned by `drive file.comments list`; no extra sorting is needed.

#### Restrictions on comment replies
- **Before adding a reply to a comment, first check whether any of the following restrictions applies**
- **Whole-document comments cannot be replied to**: a reply cannot be added to a comment with `is_whole=true` (a whole-document comment). When you meet such a comment, you must tell the user "Whole-document comments cannot be replied to".
- **Resolved comments cannot be replied to**: a reply cannot be added to a comment with `is_solved=true`. When you meet such a comment, you must tell the user "This comment has already been resolved, so it cannot be replied to".
- **Note**: if the user wants to reply to a comment and cannot because of the restrictions above, just tell them that a reply is not possible. So as not to go against what the user expects, **do not automatically look for another comment that can be replied to**.

#### Choosing between batch query and list query
- `drive file.comments batch_query` is a batch query for **when you already know the comment IDs**; a list of specific comment IDs must be passed.
- `drive file.comments list` is used to fetch the comment list page by page, and suits counting the total number of comments, iterating over all comments, fetching the "latest/last N comments" and so on.

#### Reaction / emoji situations
- When you meet a question about reactions on comments / replies (emoji, count per emoji, who reacted with what, adding/removing emoji), **first read [lark-drive-reactions.md](references/lark-drive-reactions.md) to learn how to use it**.

### Typical errors and solutions

| Error message | Cause | Solution |
|----------|------|----------|
| `not exist` | Wrong token used | Check the token type. A wiki link must be queried first to obtain `obj_token` |
| `permission denied` | No permission for the operation | Guide the user to check whether the current identity has permission for that operation on the document/file; if needed, the permission can be granted |
| `invalid file_type` | Wrong file_type parameter | Pass the correct file_type (docx/doc/sheet) according to `obj_type` |

### Granting the current app access to a document

When you need to grant document permission to **the current app (bot) itself**, first get the open_id of the app with the bot info API, then call the permission API to grant it:

```bash
# 1. Get the open_id of the current app
lark-cli api GET /open-apis/bot/v3/info --as bot
# Take bot.open_id from the return value

# 2. Grant the current app access to the document
lark-cli drive permission.members create \
  --params '{"token":"<doc_token>","type":"<resource_type>"}' \
  --data '{"member_type":"openid","member_id":"<bot_open_id>","perm":"view","type":"user"}'
```

> **Note**: this method applies only when you need to grant permission to **the current app**. To grant permission to another user, use their open_id directly; there is no need to call the bot info API.

`<resource_type>` allowed values: `doc`, `docx`, `sheet`, `bitable`, `file`, `folder`, `wiki`.

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper around common operations (`lark-cli drive +<verb> [flags]`). For an operation that has a Shortcut, prefer the Shortcut.

| Shortcut | Description |
|----------|------|
| [`+upload`](references/lark-drive-upload.md) | Upload a local file to Drive |
| [`+create-folder`](references/lark-drive-create-folder.md) | Create a Drive folder, optionally under a parent folder, with bot auto-grant support |
| [`+download`](references/lark-drive-download.md) | Download a file from Drive to local |
| [`+create-shortcut`](references/lark-drive-create-shortcut.md) | Create a shortcut to an existing Drive file in another folder |
| [`+add-comment`](references/lark-drive-add-comment.md) | Add a full-document comment, or a local comment to selected docx text (also supports wiki URL resolving to doc/docx) |
| [`+export`](references/lark-drive-export.md) | Export a doc/docx/sheet/bitable to a local file with limited polling |
| [`+export-download`](references/lark-drive-export-download.md) | Download an exported file by file_token |
| [`+import`](references/lark-drive-import.md) | Import a local file to Drive as a cloud document (docx, sheet, bitable) |
| [`+move`](references/lark-drive-move.md) | Move a file or folder to another location in Drive |
| [`+delete`](references/lark-drive-delete.md) | Delete a Drive file or folder with limited polling for folder deletes |
| [`+task_result`](references/lark-drive-task-result.md) | Poll async task result for import, export, move, or delete operations |

## API Resources

```bash
lark-cli schema drive.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli drive <resource> <method> [flags] # API call
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### files

  - `copy` — copy a file
  - `create_folder` — create a new folder
  - `list` — list the items in a folder
  - `patch` — rename a file title

### file.comments

  - `batch_query` — batch query comments
  - `create_v2` — add a whole-document/partial (selection) comment
  - `list` — list document comments page by page
  - `patch` — resolve/restore a comment

### file.comment.replys

  - `create` — add a reply
  - `delete` — delete a reply
  - `list` — list replies
  - `update` — edit a reply

### permission.members

  - `auth` — 
  - `create` — add collaborator permission
  - `transfer_owner` — 

### metas

  - `batch_query` — query document metadata

### user

  - `remove_subscription` — unsubscribe from user- and app-level events
  - `subscription` — subscribe to user- and app-level events (the one opened this time is the comment-added event)
  - `subscription_status` — query the subscription status of a user or app for a given event

### file.statistics

  - `get` — query file statistics

### file.view_records

  - `list` — query the visitor records of a document

### file.comment.reply.reactions

  - `update_reaction` — add/remove a reaction

## Permission table

| Method | Required scope |
|------|-----------|
| `files.copy` | `docs:document:copy` |
| `files.create_folder` | `space:folder:create` |
| `files.list` | `space:document:retrieve` |
| `files.patch` | `docx:document:write_only` |
| `file.comments.batch_query` | `docs:document.comment:read` |
| `file.comments.create_v2` | `docs:document.comment:create` |
| `file.comments.list` | `docs:document.comment:read` |
| `file.comments.patch` | `docs:document.comment:update` |
| `file.comment.replys.create` | `docs:document.comment:create` |
| `file.comment.replys.delete` | `docs:document.comment:delete` |
| `file.comment.replys.list` | `docs:document.comment:read` |
| `file.comment.replys.update` | `docs:document.comment:update` |
| `permission.members.auth` | `docs:permission.member:auth` |
| `permission.members.create` | `docs:permission.member:create` |
| `permission.members.transfer_owner` | `docs:permission.member:transfer` |
| `metas.batch_query` | `drive:drive.metadata:readonly` |
| `user.remove_subscription` | `docs:event:subscribe` |
| `user.subscription` | `docs:event:subscribe` |
| `user.subscription_status` | `docs:event:subscribe` |
| `file.statistics.get` | `drive:drive.metadata:readonly` |
| `file.view_records.list` | `drive:file:view_record:readonly` |
| `file.comment.reply.reactions.update_reaction` | `docs:document.comment:create` |
