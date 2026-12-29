---
name: lark-doc
version: 1.0.0
description: "Lark Docs: create and edit Lark documents. Create documents from Markdown, fetch document content, update documents (append/overwrite/replace/insert/delete), upload and download images and files in documents, and search Drive documents. Use when the user needs to create or edit a Lark document, read document content, insert images into a document, or search Drive documents. When the user wants to first locate a Drive object such as a spreadsheet or report by name or keyword, also prefer this skill's docs +search for resource discovery."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli docs --help"
---

# docs (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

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

## Important note: whiteboard editing
> **⚠️ The lark-doc skill cannot directly edit existing whiteboard content, but `docs +update` can create a new blank whiteboard**
### Scenario 1: document content and the whiteboard token already obtained via docs +fetch
If the user has already fetched the document content via `docs +fetch` and the document has a whiteboard (the returned markdown contains a `<whiteboard token="xxx"/>` tag), guide the user as follows:
1. Record the whiteboard token
2. See [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md) to learn how to edit whiteboard content
### Scenario 2: a whiteboard was just created and needs editing
When the user has just created a blank whiteboard via `docs +update` and needs to edit it:
**Step 1: create it with the blank whiteboard syntax**
- Pass `<whiteboard type="blank"></whiteboard>` directly in `--markdown`
- When multiple blank whiteboards are needed, repeat the whiteboard tag several times in the same `--markdown`
  **Step 2: record the token from the response**
- After `docs +update` succeeds, read the response field `data.board_tokens`
- `data.board_tokens` is the list of tokens of the newly created whiteboards; use these tokens directly for subsequent editing
  **Step 3: guide the editing**
- Record the token of the whiteboard to edit
- See [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md) to learn how to edit whiteboard content
### Notes
- Existing whiteboard content cannot be edited directly with lark-doc's `docs +update`
- Editing a whiteboard requires the dedicated [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md)

## Document visualization recommendations
> **💡 When writing a document that needs to express relatively complex sequences, architecture layers, logical relationships, data flows, and the like, it is recommended to draw visual diagrams on a whiteboard to significantly improve the document's readability.**
> 
> See [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md) to learn how to draw whiteboard content.

## Quick decisions
- When the user says "show me the images/attachments/media in the document" or "preview the media", prefer `lark-cli docs +media-preview`.
- When the user explicitly says "download the media", use `lark-cli docs +media-download`.
- When the target is clearly a drawing board / whiteboard / whiteboard thumbnail, you may only use `lark-cli docs +media-download --type whiteboard`; do not use `+media-preview`.
- When the user says "find me a table", "search spreadsheets by name", "find the report", or "the table I opened recently", first use `lark-cli docs +search` for resource discovery.
- `docs +search` does not search only documents / Wiki; its results directly return Drive objects such as `SHEET`.
- After getting the spreadsheet URL / token, switch to `lark-sheets` for reading, filtering, writing, and other operations inside the object.
- When the user says "add a comment to the document", "show the comments", "reply to a comment", "add an emoji / reaction to a comment", or "delete a comment emoji / reaction", **do not stay in `lark-doc`**; switch directly to `lark-drive`.

## Uncovering whiteboard needs (proactive identification)

> **Users rarely bring up "whiteboard" themselves. When creating a document, proactively identify content suited to visualization and present it with a whiteboard.**

### 🔴 Key requirements (must be followed)

**Creating a blank whiteboard ≠ task complete**. After creating a blank whiteboard, you **must continue with the lark-whiteboard skill to fill in actual content**.

### Mapping from semantics to whiteboard types

When creating/editing a document, if the document topic involves the following semantics, you should **proactively** create a whiteboard without the user asking for it:

| Semantics            | Whiteboard type  | Reference guide                                                                                        |
|---------------|-------|---------------------------------------------------------------------------------------------|
| Architecture/layering/technical solution    | Architecture diagram   | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| Process/approval/deployment/business flow | Flowchart   | [lark-whiteboard-cli/scenes/flowchart.md](../lark-whiteboard-cli/scenes/flowchart.md)       |
| Organization/hierarchy/reporting lines    | Organization chart | [lark-whiteboard-cli/scenes/organization.md](../lark-whiteboard-cli/scenes/organization.md) |
| Timeline/milestones/version planning  | Milestone chart  | [lark-whiteboard-cli/scenes/milestone.md](../lark-whiteboard-cli/scenes/milestone.md)       |
| Cause and effect/retrospective/root cause analysis    | Fishbone diagram   | [lark-whiteboard-cli/scenes/fishbone.md](../lark-whiteboard-cli/scenes/fishbone.md)         |
| Solution comparison/technology selection     | Comparison chart   | [lark-whiteboard-cli/scenes/comparison.md](../lark-whiteboard-cli/scenes/comparison.md)     |
| Cycle/flywheel/closed loop      | Flywheel diagram   | [lark-whiteboard-cli/scenes/flywheel.md](../lark-whiteboard-cli/scenes/flywheel.md)         |
| Level proportions/capability model     | Pyramid diagram  | [lark-whiteboard-cli/scenes/pyramid.md](../lark-whiteboard-cli/scenes/pyramid.md)           |
| Module dependencies/call relationships     | Architecture diagram   | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| Categorization/knowledge system     | Mind map  | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |
| Data distribution/proportions       | Pie chart    | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |

Before creating a whiteboard, you must first read the two Skills [`lark-whiteboard-cli`](../lark-whiteboard-cli/SKILL.md) and [`lark-whiteboard`](../lark-whiteboard/SKILL.md) to understand the whiteboard creation procedure.

### Complete execution procedure (must be carried out to the end)

1. **Create a blank whiteboard placeholder**: insert a blank whiteboard with `docs +create` when creating, or `docs +update` when editing
2. **Get the whiteboard token**: get the list of whiteboard tokens from `data.board_tokens` in the `docs +update` response
3. **Fill in the whiteboard content**: switch to [`lark-whiteboard-cli`](../lark-whiteboard-cli/SKILL.md) to create the whiteboard content and put it into the whiteboard
4. **Verify completion**: confirm that every whiteboard has actual content and is not blank

**Not applicable**: plain text records (logs/memos), data-dense content (use tables), or when the user has clearly said they want text only.

> ⚠️ **Warning**: if you only create a blank whiteboard without filling in content, the task is considered incomplete!

## Additional notes 
Besides searching documents / Wiki, `docs +search` also serves as the resource discovery entry point for "first locate a Drive object, then go back to the corresponding business skill to operate on it". When the user says "table / report" colloquially, start here as well.

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper for a frequent operation (`lark-cli docs +<verb> [flags]`). Prefer the Shortcut for any operation that has one.

| Shortcut | Description |
|----------|------|
| [`+search`](references/lark-doc-search.md) | Search Lark docs, Wiki, and spreadsheet files (Search v2: doc_wiki/search) |
| [`+create`](references/lark-doc-create.md) | Create a Lark document |
| [`+fetch`](references/lark-doc-fetch.md) | Fetch Lark document content |
| [`+update`](references/lark-doc-update.md) | Update a Lark document |
| [`+media-insert`](references/lark-doc-media-insert.md) | Insert a local image or file at the end of a Lark document (4-step orchestration + auto-rollback) |
| [`+media-download`](references/lark-doc-media-download.md) | Download document media or whiteboard thumbnail (auto-detects extension) |
| [`+whiteboard-update`](references/lark-doc-whiteboard-update.md) | Update an existing whiteboard in lark document with whiteboard dsl. Such DSL input from stdin. refer to lark-whiteboard skill for more details. |
