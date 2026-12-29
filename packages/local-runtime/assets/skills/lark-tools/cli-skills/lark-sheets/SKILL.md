---
name: lark-sheets
version: 1.1.0
description: "Lark Sheets: create and operate spreadsheets. Create a spreadsheet and write headers and data, read and write cells, append row data, find cell content in a known spreadsheet, export spreadsheet files. Use when the user wants to create a spreadsheet, read/write data in bulk, find content in a known spreadsheet, or export or download a spreadsheet. If the user wants to search Drive for spreadsheet files by name or keyword, instead use docs +search from lark-doc to locate the resource first."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli sheets --help"
---

# sheets (v3)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Quick decisions
- To find spreadsheet files in Drive by title or keyword, first use `lark-cli docs +search`.
- `docs +search` returns `SHEET` results directly; do not misread it as only able to search documents / Wiki.
- Once you know the spreadsheet URL / token, move on to operations inside the object such as `sheets +info`, `sheets +read`, `sheets +find`.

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

**Operation flow (important):**

1. **create** — create a filter
   - Use when creating a filter for the first time
   - ⚠️ range must cover all columns to be filtered (e.g. B1:E200)
   - If a filter already exists, using create again overwrites the whole filter

2. **update** — update a filter
   - Use to add/update the condition of a given column on an existing filter
   - Only col and condition need to be specified; range is not needed

3. **delete** — delete a filter

4. **get** — get the filter status

**Multi-column filter example:**

Create a double filter on media name (column B) and sentiment analysis (column E):

```bash
# 1. Delete the existing filter (if any)
lark-cli sheets spreadsheet.sheet.filters delete \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}'

# 2. Create the first filter, with range covering all columns to filter
lark-cli sheets spreadsheet.sheet.filters create \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}' \
  --data '{"col":"B","condition":{"expected":["xx"],"filter_type":"multiValue"},"range":"<sheet_id>!B1:E200"}'

# 3. Add the second filter condition
lark-cli sheets spreadsheet.sheet.filters update \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}' \
  --data '{"col":"E","condition":{"expected":["xx"],"filter_type":"multiValue"}}'
```

**Common errors:**
- `Wrong Filter Value`: a filter already exists; delete it first, then create
- `Excess Limit`: a condition for the same column was added again during update

### Cell data types

In shortcuts that accept a 2D array (`--values` of `+write`/`+append`, `--data` of `+create`), each cell value supports the following types. **Formulas, links with text, @mentions of people, @mentions of documents and dropdown lists must use the object format**; passing a string directly stores it as plain text.

| Type | Write format | Example |
|------|---------|------|
| String | `"text"` | `"hello"` |
| Number | `number` | `123`, `3.14` |
| Date | `number` (days since 1899-12-30; the cell date format must be set first) | `42101` |
| Link (URL only) | `"URL string"` | `"https://example.com"` |
| Link (with text) | `{"type":"url","text":"display text","link":"URL"}` | `{"type":"url","text":"Lark","link":"https://www.feishu.cn"}` |
| Email | `"email string"` | `"user@example.com"` |
| **Formula** | `{"type":"formula","text":"=formula"}` | `{"type":"formula","text":"=SUM(A1:A10)"}` |
| @mention a person | `{"type":"mention","text":"identifier","textType":"email\|openId\|unionId","notify":false}` | `{"type":"mention","text":"user@example.com","textType":"email","notify":false}` (notify is optional, default false; set it to true only when the user explicitly asks for a notification) |
| @mention a document | `{"type":"mention","textType":"fileToken","text":"token","objType":"type"}` | `{"type":"mention","textType":"fileToken","text":"shtXXX","objType":"sheet"}` |
| Dropdown list | `{"type":"multipleValue","values":[value1,value2]}` | `{"type":"multipleValue","values":["Option A","Option B"]}` |

**Formula writing example**:

```bash
# ✅ Correct: use the object format
lark-cli sheets +write --url "URL" --sheet-id "sheetId" --range "C6" \
  --values '[[{"type":"formula","text":"=SUM(C2:C5)"}]]'

# ❌ Wrong: passing a string directly stores it as plain text
lark-cli sheets +write --url "URL" --sheet-id "sheetId" --range "C6" \
  --values '[["=SUM(C2:C5)"]]'
```

> **Formula syntax reference**: when Lark-specific rules are involved, such as ARRAYFORMULA, native array functions, MAP/LAMBDA, date differences or Excel formula rewriting, first read [`references/lark-sheets-formula.md`](references/lark-sheets-formula.md).

**Limits**:
- Formulas support IMPORTRANGE cross-spreadsheet references (up to 5 levels of nesting, up to 100 references per worksheet)
- @mentioning people supports only users in the same tenant, up to 50 per call
- For dropdown lists, you **must configure the dropdown options first**, otherwise a `multipleValue` write becomes plain text. See [`references/lark-sheets-set-dropdown.md`](references/lark-sheets-set-dropdown.md) for how to configure them. Strings in the values cannot contain commas

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper for common operations (`lark-cli sheets +<verb> [flags]`). Prefer the Shortcut for operations that have one.

| Shortcut | Description |
|----------|------|
| [`+info`](references/lark-sheets-info.md) | View spreadsheet and sheet information |
| [`+read`](references/lark-sheets-read.md) | Read spreadsheet cell values |
| [`+write`](references/lark-sheets-write.md) | Write to spreadsheet cells (overwrite mode) |
| [`+write-image`](references/lark-sheets-write-image.md) | Write an image into a spreadsheet cell |
| [`+append`](references/lark-sheets-append.md) | Append rows to a spreadsheet |
| [`+find`](references/lark-sheets-find.md) | Find cells in a spreadsheet |
| [`+create`](references/lark-sheets-create.md) | Create a spreadsheet (optional header row and initial data) |
| [`+export`](references/lark-sheets-export.md) | Export a spreadsheet (async task polling + optional download) |
| [`+merge-cells`](references/lark-sheets-merge-cells.md) | Merge cells in a spreadsheet |
| [`+unmerge-cells`](references/lark-sheets-unmerge-cells.md) | Unmerge (split) cells in a spreadsheet |
| [`+replace`](references/lark-sheets-replace.md) | Find and replace cell values |
| [`+set-style`](references/lark-sheets-set-style.md) | Set cell style for a range |
| [`+batch-set-style`](references/lark-sheets-batch-set-style.md) | Batch set cell styles for multiple ranges |
| [`+add-dimension`](references/lark-sheets-add-dimension.md) | Add rows or columns at the end of a sheet |
| [`+insert-dimension`](references/lark-sheets-insert-dimension.md) | Insert rows or columns at a specified position |
| [`+update-dimension`](references/lark-sheets-update-dimension.md) | Update row or column properties (visibility, size) |
| [`+move-dimension`](references/lark-sheets-move-dimension.md) | Move rows or columns to a new position |
| [`+delete-dimension`](references/lark-sheets-delete-dimension.md) | Delete rows or columns |
| [`+create-filter-view`](references/lark-sheets-create-filter-view.md) | Create a filter view |
| [`+update-filter-view`](references/lark-sheets-update-filter-view.md) | Update a filter view |
| [`+list-filter-views`](references/lark-sheets-list-filter-views.md) | List all filter views in a sheet |
| [`+get-filter-view`](references/lark-sheets-get-filter-view.md) | Get a filter view by ID |
| [`+delete-filter-view`](references/lark-sheets-delete-filter-view.md) | Delete a filter view |
| [`+create-filter-view-condition`](references/lark-sheets-create-filter-view-condition.md) | Create a filter condition on a filter view |
| [`+update-filter-view-condition`](references/lark-sheets-update-filter-view-condition.md) | Update a filter condition |
| [`+list-filter-view-conditions`](references/lark-sheets-list-filter-view-conditions.md) | List all filter conditions of a filter view |
| [`+get-filter-view-condition`](references/lark-sheets-get-filter-view-condition.md) | Get a filter condition by column |
| [`+delete-filter-view-condition`](references/lark-sheets-delete-filter-view-condition.md) | Delete a filter condition |

### Dropdown lists

| Shortcut | Description |
|----------|------|
| [`+set-dropdown`](references/lark-sheets-set-dropdown.md) | Set up a dropdown list (prerequisite step for `multipleValue` writes) |
| [`+update-dropdown`](references/lark-sheets-update-dropdown.md) | Update dropdown list options |
| [`+get-dropdown`](references/lark-sheets-get-dropdown.md) | Query dropdown list configuration |
| [`+delete-dropdown`](references/lark-sheets-delete-dropdown.md) | Delete a dropdown list |

## API Resources

```bash
lark-cli schema sheets.<resource>.<method>   # You must check the parameter structure before calling the API
lark-cli sheets <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### spreadsheets

  - `create` — create a spreadsheet
  - `get` — get spreadsheet information
  - `patch` — modify spreadsheet properties

### spreadsheet.sheet.filters

  - `create` — create a filter
  - `delete` — delete a filter
  - `get` — get a filter
  - `update` — update a filter

### spreadsheet.sheets

  - `find` — find cells

## Permission table

| Method | Required scope |
|------|-----------|
| `spreadsheets.create` | `sheets:spreadsheet:create` |
| `spreadsheets.get` | `sheets:spreadsheet.meta:read` |
| `spreadsheets.patch` | `sheets:spreadsheet.meta:write_only` |
| `spreadsheet.sheet.filters.create` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheet.filters.delete` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheet.filters.get` | `sheets:spreadsheet:read` |
| `spreadsheet.sheet.filters.update` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheets.find` | `sheets:spreadsheet:read` |

