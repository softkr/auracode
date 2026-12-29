
# docs +fetch (fetch a Lark cloud document)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

## Commands

```bash
# Fetch document content (default output is Markdown text)
lark-cli docs +fetch --doc "https://xxx.feishu.cn/docx/Z1FjxxxxxxxxxxxxxxxxxxxtnAc"

# Pass a token directly
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc

# Wiki URLs are also supported
lark-cli docs +fetch --doc "https://xxx.feishu.cn/wiki/Z1FjxxxxxxxxxxxxxxxxxxxtnAc"

# Fetch page by page (large documents)
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc --offset 0 --limit 50

# Human-readable output
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc --format pretty
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--doc` | Yes | Document URL or token (`/docx/` and `/wiki/` links supported; the system extracts the token automatically) |
| `--offset` | No | Pagination offset |
| `--limit` | No | Page size |
| `--format` | No | Output format: json (default, includes fields such as title, markdown, has_more) \| pretty |

## Important: handling images, files and whiteboards

**Images, files and whiteboards in a document must be retrieved separately with separate media shortcuts.**

### Recognition format

In the returned Markdown, media files appear as HTML tags.

- **Images**:
  ```html
  <image token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc" width="1833" height="2491" align="center"/>
  ```

- **Files**:
  ```html
  <view type="1">
    <file token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc" name="skills.zip"/>
  </view>
  ```

- **Whiteboards**:
  ```html
  <whiteboard token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc"/>
  ```
- Editing whiteboards: see [SKILL.md](../SKILL.md#important-note-whiteboard-editing)

### Retrieval steps

1. Extract the `token` attribute value from the HTML tag
2. If the target is an image/file asset and the user only wants to view or preview it, call [`lark-doc-media-preview`](lark-doc-media-preview.md) (`docs +media-preview`):
   ```bash
   lark-cli docs +media-preview --token "extracted token" --output ./preview_media
   ```
3. If the user explicitly asked to download, or the target is `<whiteboard token="..."/>`, call [`lark-doc-media-download`](lark-doc-media-download.md) (`docs +media-download`):
   ```bash
   lark-cli docs +media-download --token "extracted token" --output ./downloaded_media
   ```

## Wiki URL handling strategy

Behind a Wiki link (`/wiki/TOKEN`) there may be various document types, such as a cloud document, spreadsheet or Base. When the type is not certain, **do not assume it is a cloud document**; you MUST query the actual type first.

### Procedure

1. **First call lark-wiki to resolve the wiki token**
2. **Get `obj_type` (actual document type) and `obj_token` (actual document token) from the returned `node`**
3. **Call the corresponding tool according to `obj_type`**:

| obj_type | Tool | Description |
|----------|------|------|
| `docx` | `lark-doc-fetch` | Cloud document |
| `sheet` | `lark-sheet` | Spreadsheet |
| `bitable` | `lark-base` | Base |
| Other | Tell the user it is not yet supported | — |

## Important: task cards (task tag)

By default, `docs +fetch` does not query or expand details of tasks embedded in a document (task title, status, assignee and so on).
It keeps a task reference in the returned Markdown and returns the task ID (GUID), for example:

```html
<task task-id="30597dc9-262e-4597-97f4-f8efcd1aeb95"></task>
```

If the user wants to see the details of that task, call the task CLI again with the returned `task-id` to query it.

```bash
lark-cli task tasks get --as user --params '{"task_guid":"30597dc9-262e-4597-97f4-f8efcd1aeb95"}'
```

## Tool combinations

| Need | Tool |
|------|------|
| Fetch document text | `docs +fetch` |
| Preview image/file assets | `docs +media-preview` |
| Download images/files/whiteboards | `docs +media-download` |
| Create a new document | `docs +create` |
| Update document content | `docs +update` |

## See also

- [lark-doc-create](lark-doc-create.md) — create a document
- [lark-doc-update](lark-doc-update.md) — update a document
- [lark-doc-media-preview](lark-doc-media-preview.md) — preview assets
- [lark-doc-media-download](lark-doc-media-download.md) — download assets/whiteboard thumbnails
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
