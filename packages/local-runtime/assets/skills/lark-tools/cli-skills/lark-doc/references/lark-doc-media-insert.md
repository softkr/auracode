
# docs +media-insert (insert an image/file at the end of a document)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Combines the three steps "create empty block → upload file → set token" into one command and inserts a local image or file at the **end of the document**.

## Commands

```bash
# Insert an image (default)
lark-cli docs +media-insert --doc doxcnXXX --file ./image.png

# doc accepts a docx URL directly (document_id is extracted automatically)
lark-cli docs +media-insert --doc "https://xxx.feishu.cn/docx/doxcnXXX" --file ./image.png

# If the previous step was create-doc, prefer passing the doc_id from its return value
# Do not pass a doc_url of the form /wiki/... directly to docs +media-insert
lark-cli docs +media-insert --doc doxcnReturnedByCreateDoc --file ./image.png

# Insert a file (not an image)
lark-cli docs +media-insert --doc doxcnXXX --file ./spec.pdf --type file

# Image alignment and description (caption)
lark-cli docs +media-insert --doc doxcnXXX --file ./arch.png --align center --caption "Architecture diagram"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--doc <id>` | Yes | Document ID or docx URL (automatic extraction is supported only for the `/docx/<document_id>` form. **Automatic extraction from `/wiki/...` URLs is not supported**) |
| `--file <path>` | Yes | Local file path (switches to chunked upload automatically if the file is larger than 20MB) |
| `--type <type>` | No | `image` (default) or `file` |
| `--align <align>` | No | Images only: `left` / `center` (default) / `right` |
| `--caption <text>` | No | Images only: image description |

> [!IMPORTANT]
> If the previous step was [`lark-doc-create`](lark-doc-create.md) and, in a Wiki/knowledge space case, it returned a `doc_url` of the form `/wiki/...`, do not pass this `doc_url` directly when you later call `docs +media-insert`; prefer passing `doc_id`.

## Output

On success, the command outputs JSON containing `document_id`, `block_id`, `file_token`, `file_name` and `type`.

> [!CAUTION]
> This is a **write operation** (it changes the document content) — you MUST confirm the intent of the user before running it.

## See also

- [lark-doc-fetch](lark-doc-fetch.md) — fetch document content (can be used to check the insertion result and to extract media tokens)
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters