
# docs +update (update a Lark cloud document)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the content of a Lark cloud document; 7 update modes are supported. Prefer partial updates (replace_range/append/insert_before/insert_after) and use overwrite with care (it empties the document and rewrites it, so images, comments and so on can be lost).

## Important notes
> **⚠️ The html tags mentioned in this document do not need to be escaped in Markdown! Escaping them makes insertion of the related table, Base, whiteboard and other blocks fail**

## Commands

```bash
# Append content
lark-cli docs +update --doc "<doc_id_or_url>" --mode append --markdown "## New section\n\nAdditional content"

# Targeted replacement (located by content)
lark-cli docs +update --doc "<doc_id>" --mode replace_range --selection-with-ellipsis "Old heading...old ending" --markdown "## New content"

# Targeted replacement (located by heading)
lark-cli docs +update --doc "<doc_id>" --mode replace_range --selection-by-title "## Feature description" --markdown "## Feature description\n\nNew content"

# Replace throughout
lark-cli docs +update --doc "<doc_id>" --mode replace_all --selection-with-ellipsis "Alice" --markdown "Bob"

# Insert before
lark-cli docs +update --doc "<doc_id>" --mode insert_before --selection-with-ellipsis "## Dangerous operations" --markdown "> Warning: the following requires caution!"

# Insert after
lark-cli docs +update --doc "<doc_id>" --mode insert_after --selection-with-ellipsis "Code example" --markdown "**Output example**: result = 42"

# Delete content
lark-cli docs +update --doc "<doc_id>" --mode delete_range --selection-by-title "## Deprecated section"

# Overwrite (caution)
lark-cli docs +update --doc "<doc_id>" --mode overwrite --markdown "# Entirely new content"

# Update the title at the same time
lark-cli docs +update --doc "<doc_id>" --mode append --markdown "## Change log" --new-title "Document v2.0"

# Add two blank whiteboards after the specified content
lark-cli docs +update --doc "<doc_id>" --mode insert_after --selection-with-ellipsis "Ordered list" --markdown $'<whiteboard type="blank"></whiteboard>\n<whiteboard type="blank"></whiteboard>'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--doc` | Yes | Document URL or token |
| `--mode` | Yes | Update mode (see the description of the 7 modes below) |
| `--markdown` | Depends on mode | New content (Lark-flavored Markdown). Not needed in delete_range mode; required in the other modes. To add a blank whiteboard, pass `<whiteboard type="blank"></whiteboard>` as is. If you need several whiteboards, repeat the tag several times within the same markdown |
| `--selection-with-ellipsis` | Depends on mode | Locate by content (for example `"start...end"`). Cannot be used with `--selection-by-title` |
| `--selection-by-title` | Depends on mode | Locate by heading (for example `"## Section name"`). Cannot be used with `--selection-with-ellipsis` |
| `--new-title` | No | Update the document title at the same time |

# Ways of locating

The locating modes (replace_range/replace_all/insert_before/insert_after/delete_range) support two methods; choose one.

## selection-with-ellipsis - by content

Two forms are supported:

1. **Range match**: `start content...end content`
   - Matches everything from the start to the end (including what is in between)
   - 10-20 characters are recommended to ensure uniqueness

2. **Exact match**: `full content` (no `...`)
   - Matches the full text content
   - Suited to replacing short text, keywords and so on

**Escaping**: if the content to match itself contains `...`, use `\.\.\.` to express three literal dots.

Examples:
- `Hello...world` → matches any content from "Hello" through "world"
- `Hello\.\.\.world` → matches the literal "Hello...world"

**Recommendation**: if the document contains several `...`, it is recommended to locate precisely with longer context to avoid ambiguity.

## selection-by-title - by heading

Format: `## Section heading` (the # prefix is optional)

Automatically locates the whole section (from that heading up to the next heading of the same or a higher level).

**Examples**:
- `## Feature description` → locates the level-2 heading "Feature description" and everything under it
- `Feature description` → locates the heading "Feature description" at any level and its content

# Optional parameters

## new-title

Updates the document title. If this parameter is given, the document title is updated after the document content is updated.

**Characteristics**:
- Plain text only; rich text is not supported
- Length limit: 1-800 characters
- Can be used with any mode
- The title update runs after the content update

# Return value

## Success

```json
{
  "success": true,
  "doc_id": "document ID",
  "mode": "mode used",
  "board_tokens": ["optional: list of newly created whiteboard tokens"],
  "message": "Document updated (xxx mode)",
  "warnings": ["optional: list of warnings"],
  "log_id": "request log ID"
}
```

If this `docs +update` created whiteboards, the response additionally returns `board_tokens`. In the successful JSON output of the CLI, read `data.board_tokens` for later whiteboard editing.

## Asynchronous mode (timeouts on large documents)

```json
{
  "task_id": "async_task_xxxx",
  "message": "The document update was submitted for asynchronous processing. Query the status with task_id",
  "log_id": "request log ID"
}
```

## Errors

```json
{
  "error": "[error code] error message\n💡 Suggestion: suggested fix\n📍 Context: context information",
  "log_id": "request log ID"
}
```

---

# Usage examples

## append - add to the end

```bash
lark-cli docs +update --doc "document ID or URL" --mode append --markdown "## New section\n\nAppended content..."
```

## replace_range - targeted replacement

Using `--selection-with-ellipsis`:
```bash
lark-cli docs +update --doc "document ID" --mode replace_range --selection-with-ellipsis "## Old heading...old ending." --markdown "## New heading\n\nNew content..."
```

Using `--selection-by-title` (replace the whole section):
```bash
lark-cli docs +update --doc "document ID" --mode replace_range --selection-by-title "## Feature description" --markdown "## Feature description\n\nUpdated content..."
```

## replace_all - replace throughout

```bash
lark-cli docs +update --doc "document ID" --mode replace_all --selection-with-ellipsis "Alice" --markdown "Bob"
```

The return value includes a `replace_count` field giving the number of replacements.

**Note**:
- Unlike `replace_range`, `replace_all` allows multiple matches
- An error is returned if nothing matches
- `--markdown` may be an empty string, meaning all matching content is deleted

## delete_range - delete content

```bash
lark-cli docs +update --doc "document ID" --mode delete_range --selection-by-title "## Deprecated section"
```

Note: delete_range mode does not need the `--markdown` parameter.

## overwrite - full overwrite

⚠️ It empties the document and rewrites it, so images, comments and so on can be lost. Use it only when the document has to be rebuilt completely.

```bash
lark-cli docs +update --doc "document ID" --mode overwrite --markdown "# New document\n\nEntirely new content..."
```

## Creating blank whiteboards

When the user wants to "add a blank whiteboard", do not use a Mermaid placeholder diagram; pass the whiteboard tag directly with `--markdown`.

Examples of natural-language requests:
- "Add a blank whiteboard at the end of this document for me"

```bash
# Append one blank whiteboard
lark-cli docs +update --doc "document ID" --mode append --markdown '<whiteboard type="blank"></whiteboard>'

# Add two blank whiteboards after the specified content
lark-cli docs +update --doc "document ID" --mode insert_after --selection-with-ellipsis "Ordered list" --markdown $'<whiteboard type="blank"></whiteboard>\n<whiteboard type="blank"></whiteboard>'
```

On success, `data.board_tokens` in the response is the list of tokens of the newly created whiteboards. To keep editing these whiteboards later, use these tokens as they are.

---

# Best practices

## Important: editing whiteboards

> **⚠️ docs +update cannot edit the content of existing whiteboards, but it can create new blank whiteboards**

Editing whiteboards: see [SKILL.md](../SKILL.md#important-note-whiteboard-editing)

## Small, precise replacements

When modifying document content, **the smaller the targeted range, the safer**. Especially for nested blocks such as tables and grid columns, target exactly the text to be changed so that other content is not affected.

## Protect content that cannot be recreated

Content such as images, whiteboards, spreadsheets, Bases and tasks is stored as tokens, so it **cannot be read out and then written back as is**.

**Protection strategy**:
- When replacing, avoid areas that contain such content
- Target the plain text parts precisely and modify those

## Step-by-step updates are better than a full overwrite

When modifying several places:
- ✅ Replace small ranges several times and modify step by step
- ⚠️ Be careful about rewriting the whole document with `overwrite` unless you judge that the risk is fully under control

**Reason**: partial updates keep existing media, comments and collaboration history, so they are safer and more reliable.

## In insert mode, watch the insertion position when you widen the targeted range

When using `insert_before` or `insert_after`, if the target content appears more than once, widen the `--selection-with-ellipsis` range to locate it uniquely.

**Key point**: the insertion position is based on the **boundary** of the matched range.
- `insert_after` → inserts after the **end** of the matched range
- `insert_before` → inserts before the **start** of the matched range

## Fixing whiteboard syntax errors

When `docs +create` or `docs +update` returns a warning that writing a whiteboard failed:
1. The warning contains a whiteboard tag (for example `<whiteboard token="xxx"/>`)
2. Analyze the error information and fix the Mermaid/PlantUML syntax
3. Replace with `--mode replace_range`: use the whiteboard tag from the warning for `--selection-with-ellipsis`, and provide the corrected code block in `--markdown`
4. Submit again to verify

---

# Notes

- **Markdown syntax**: Lark extended syntax is supported. For details see the [lark-doc-create](lark-doc-create.md) tool document

## See also

- [lark-doc-fetch](lark-doc-fetch.md) — fetch a document
- [lark-doc-create](lark-doc-create.md) — create a document (includes the full Markdown format reference)
- [lark-doc-media-insert](lark-doc-media-insert.md) — insert images/files into a document
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
