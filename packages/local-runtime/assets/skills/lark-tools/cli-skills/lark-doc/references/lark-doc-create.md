
# docs +create (create a Lark cloud document)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Create a new Lark cloud document from Lark-flavored Markdown content.

## Important notes
> **⚠️ The html tags mentioned in this document do not need to be escaped in Markdown! Escaping them makes insertion of the related table, Base, whiteboard and other blocks fail**

## Commands

```bash
# Create a simple document
lark-cli docs +create --title "Project plan" --markdown "## Goals\n\n- Goal 1\n- Goal 2"

# Create in a specific folder
lark-cli docs +create --title "Meeting notes" --folder-token fldcnXXXX --markdown "## Discussion topics\n\n1. Progress\n2. Plan"

# Create under a Wiki node
lark-cli docs +create --title "Technical documentation" --wiki-node wikcnXXXX --markdown "## API description"

# Create at the root of a knowledge space
lark-cli docs +create --title "Overview" --wiki-space 7000000000000000000 --markdown "## Project overview"

# Create in the personal Wiki
lark-cli docs +create --title "Study notes" --wiki-space my_library --markdown "## Notes"
```

## Return value

On successful execution, the tool returns a JSON object containing the following fields.

- **`doc_id`**(string): unique identifier (token) of the document, in the form `doxcnXXXXXXXXXXXXXXXXXXX`
- **`doc_url`**(string): document access link, can be opened directly in a browser
- **`message`**(string): operation result message, for example "Document created"
- **`permission_grant`**(object, optional): returned only with `--as bot`; reports whether manage permission was automatically granted to the current CLI user

> [!IMPORTANT]
> When a document is created under `wiki_node` or `wiki_space`, the returned `doc_url` may be a Wiki link of the form `/wiki/...` rather than a document link of the form `/docx/...`.
> If you then need to call a skill such as [`lark-doc-media-insert`](lark-doc-media-insert.md), which currently supports only `doc_id` or automatic extraction from a `/docx/...` URL, do not reuse this `doc_url` as is; prefer the `doc_id` from the return value.

> [!IMPORTANT]
> If a document is **created with app identity (bot)**, as with `lark-cli docs +create --as bot`, then after the document is created successfully the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on that document**.
>
> When creating with app identity, the result additionally returns a `permission_grant` field that states the authorization result explicitly.
> - `status = granted`: the current CLI user has received manage permission on the document
> - `status = skipped`: no usable current-user `open_id` exists locally, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent continue granting permission to the current user with app identity (bot)
> - `status = failed`: the document was created, but automatically authorizing the user failed. The failure reason is included, along with a suggestion to retry later or keep handling the document with the bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Important: visualization procedure after creating a document

If the document contains a blank whiteboard (`<whiteboard type="blank"></whiteboard>`), **you MUST continue with the following steps**.

1. Record the token of every newly created whiteboard from the `data.board_tokens` field of the return value
2. Immediately switch to the [`lark-whiteboard`](../lark-whiteboard/SKILL.md) skill
3. Fill each whiteboard with real content using the `whiteboard +update` command (Mermaid/PlantUML/DSL)
4. The task is complete only after you confirm that every whiteboard has real content

**Creating only blank whiteboards is not enough!** If you create blank whiteboards without filling in their content, the task is considered incomplete.

> ⚠️ **Warning**: You MUST check whether the return value has a `board_tokens` field. If it does, blank whiteboards were created and you must go on to fill in their content!

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--markdown` | Yes | Markdown content of the document (Lark-flavored Markdown format) |
| `--title` | No | Document title |
| `--folder-token` | No | Parent folder token (cannot be used with `--wiki-node` or `--wiki-space`) |
| `--wiki-node` | No | Wiki node token or URL (cannot be used with `--folder-token` or `--wiki-space`) |
| `--wiki-space` | No | Knowledge space ID; the special value `my_library` means the personal Wiki (cannot be used with `--folder-token` or `--wiki-node`) |

### markdown (required)
The Markdown content of the document, in Lark-flavored Markdown format.

The markdown content passed when calling this tool should be clearly structured, richly styled and highly readable. Make appropriate use of callout blocks, grid columns, tables, images, blank whiteboards and so on to combine text and visuals.

Follow these principles.
- **Clear structure**: no more than 4 heading levels; highlight key information with Callout
- **Visual rhythm**: break up long blocks of text with dividers, grid columns and tables
- **Text and visuals together**: when a process, architecture or sketch needs visualizing, prefer images, tables or blank whiteboards
- **Restraint and whitespace**: do not overuse Callout; bold only key words
- **Proactive whiteboards**: when the document involves logical relationships such as architecture, process, organization, timeline or cause and effect, proactively insert a blank whiteboard and fill it afterwards with lark-whiteboard. However, do not insert one if the user explicitly said they want text only or the content is better suited to a table. For details see [Uncovering whiteboard needs](../SKILL.md#uncovering-whiteboard-needs-proactive-identification)

When the user explicitly asks for a particular style or tone, the request of the user takes precedence!

**Important notes**:
- **No duplicate title**: do not start the markdown content with a level-1 heading identical to title! The title parameter is already the document title, so the markdown must start directly with the body
- **Table of contents**: Lark generates it automatically, so there is no need to add one by hand
- Markdown syntax must follow the Lark-flavored Markdown specification. See the "Content format" section below
- When creating a long document, it is strongly recommended to create it in pieces together with `docs +update --mode append` to improve the success rate

### folder-token (optional)
Token of the parent folder. If not specified, the document is created at the root of the personal space of the user.

folder_token can be taken from a Lark folder URL, which has the form `https://xxx.feishu.cn/drive/folder/fldcnXXXX`, where `fldcnXXXX` is the folder_token.

### wiki-node (optional)
Wiki node token or URL (optional; if passed, the document is created under that node; cannot be used with folder-token or wiki-space)

wiki_node can be taken from a Lark Wiki page URL, which has the form `https://xxx.feishu.cn/wiki/wikcnXXXX`, where `wikcnXXXX` is the wiki_node token.

### wiki-space (optional)
Knowledge space ID (optional; if passed, the document is created at the root of that space. The special value `my_library` means the personal Wiki of the user. Cannot be used with wiki-node or folder-token)

wiki_space can be taken from the URL of the knowledge space settings page, which has the form `https://xxx.feishu.cn/wiki/settings/7000000000000000000`, where `7000000000000000000` is the wiki_space ID.

**Parameter precedence**: wiki-node > wiki-space > folder-token

## Examples

### Example 1: create a simple document

```bash
lark-cli docs +create --title "Project plan" --markdown "## Project overview\n\nThis is a new project.\n\n## Goals\n\n- Goal 1\n- Goal 2"
```

### Example 2: use Lark extended syntax

```bash
lark-cli docs +create --title "Product requirements" --markdown '<callout emoji="💡" background-color="light-blue">\nImportant requirement description\n</callout>'
```

# Content format

Document content uses the **Lark-flavored Markdown** format. It is an extension of standard Markdown that supports all Lark document block types and rich text.

## General rules

- Use standard Markdown syntax as the base
- Use custom XML tags for Lark-specific features (see each feature section for the specific tags)
- Escape with a backslash only when a character would be interpreted as Markdown / Lark rich-text syntax: ``* ~ ` $ [ ] < > { } | ^``
- Do not over-escape isolated characters in plain text. For example, `5 * 3`, `version~1.0` and `final_trajectory` should usually be left as is; escaping is needed only when you want to show literally a notation that would apply formatting, such as `*italic*`, `**bold**` or `~~strikethrough~~`

---

## Basic block types

### Text (paragraph)

```markdown
Plain text paragraph

**Bold text** within a paragraph

Separate multiple paragraphs with a blank line.

Centered text {align="center"}
Right-aligned text {align="right"}
```

**Paragraph alignment**: the `{align="left|center|right"}` syntax is supported. It can be combined with color: `{color="blue" align="center"}`

### Headings

Lark supports 9 heading levels. H1-H6 use standard Markdown syntax; H7-H9 use HTML tags.

```markdown
# Level 1 heading
## Level 2 heading
### Level 3 heading
#### Level 4 heading
##### Level 5 heading
###### Level 6 heading
<h7>Level 7 heading</h7>
<h8>Level 8 heading</h8>
<h9>Level 9 heading</h9>

# Colored heading {color="blue"}
## Red heading {color="red"}
# Centered heading {align="center"}
## Blue centered heading {color="blue" align="center"}
```

**Heading attributes**: the `{color="color name"}` and `{align="left|center|right"}` syntax is supported and can be combined. Color values: red, orange, yellow, green, blue, purple, gray. Use this feature sparingly.

### Lists

Indent nested ordered and unordered lists with a tab or 2 spaces.

```markdown
- Unordered item 1
  - Unordered item 1.a
  - Unordered item 1.b

1. Ordered item 1
2. Ordered item 2

- [ ] To do
- [x] Done
```

### Quote blocks

```markdown
> This is a quotation
> It can span multiple lines

> Formatting such as **bold** and *italic* is supported inside a quote
```

### Code blocks

**Note**: only fenced code blocks (` ``` `) are supported; indented code blocks are not.

````markdown
```python
print("Hello")
```
````

Supported languages: python, javascript, go, java, sql, json, yaml, shell and others.

### Dividers

```markdown
---
```

---

## Rich text formatting

### Text styles

`**bold**` `*italic*` `~~strikethrough~~` `` `inline code` `` `<u>underline</u>`

### Text color

`<text color="red">red</text>` `<text background-color="yellow">yellow background</text>`

Supported: red, orange, yellow, green, blue, purple, gray

### Links

`[link text](https://example.com)` (anchor links are not supported)

### Inline equations (LaTeX)

`$E = mc^2$` (spaces required before and after the `$`) or `<equation>E = mc^2</equation>` (no restrictions, recommended)

---

## Advanced block types

### Callout blocks (Callout)

```html
<callout emoji="✅" background-color="light-green" border-color="green">
Supports **formatted** content and can contain multiple blocks
</callout>
```

**Attributes**: emoji (use emoji characters such as ✅ ⚠️ 💡), background-color, border-color, text-color

**Background colors**: light-red/red, light-blue/blue, light-green/green, light-yellow/yellow, light-orange/orange, light-purple/purple, pale-gray/light-gray/dark-gray

**Common combinations**: 💡light-blue (tip) ⚠️light-yellow (warning) ❌light-red (danger) ✅light-green (success)

**Limits**: callout child blocks support only text, headings, lists, to-dos and quotes. Code blocks, tables and images are not supported.

### Grid columns (Grid)

Suited to comparisons and side-by-side display. Supports 2-5 columns:

#### Two columns (equal width)

```html
<grid cols="2">
<column>

Left column content

</column>
<column>

Right column content

</column>
</grid>
```

#### Three columns with custom widths

```html
<grid cols="3">
<column width="20">Left column (20%)</column>
<column width="60">Middle column (60%)</column>
<column width="20">Right column (20%)</column>
</grid>
```

**Attributes**: `cols` (number of columns, 2-5), `width` (column width percentage, totaling 100; can be omitted for equal widths)

### Tables

#### Standard Markdown tables

```markdown
| Column 1 | Column 2 | Column 3 |
|------|------|------|
| Cell 1 | Cell 2 | Cell 3 |
| Cell 4 | Cell 5 | Cell 6 |
```

#### Lark extended tables

Use when a cell needs complex content (lists, code blocks, callout blocks and so on).

**Hierarchy** (MUST be followed strictly):
```
<lark-table>                    <- table container
  <lark-tr>                     <- row (only lark-tr may be a direct child)
    <lark-td>content</lark-td>     <- cell (only lark-td may be a direct child)
    <lark-td>content</lark-td>     <- every row must have the same number of lark-td!
  </lark-tr>
</lark-table>
```

**Attributes**:
- `column-widths`: column widths, comma-separated pixel values, total width about 730
- `header-row`: whether the first row is a header (`"true"` or `"false"`)
- `header-column`: whether the first column is a header (`"true"` or `"false"`)

**Writing cells**: blank lines are required before and after the content
```html
<lark-td>

Write the content here

</lark-td>
```

**Full example** (2 rows, 3 columns):
```html
<lark-table column-widths="200,250,280" header-row="true">
<lark-tr>
<lark-td>

**Header 1**

</lark-td>
<lark-td>

**Header 2**

</lark-td>
<lark-td>

**Header 3**

</lark-td>
</lark-tr>
<lark-tr>
<lark-td>

Plain text

</lark-td>
<lark-td>

- List item 1
- List item 2

</lark-td>
<lark-td>

Code content

</lark-td>
</lark-tr>
</lark-table>
```

**Limits**: Grid and nested tables are not supported inside cells

**Merged cells**: `rowspan/colspan` attributes are returned on read; creating them is not yet supported

**Prohibited**:
- Mixing in Markdown table syntax (`|---|`)
- Using `<br/>` for line breaks
- Omitting `<lark-td>` tags

### Images

```html
<image url="https://example.com/image.png" width="800" height="600" align="center" caption="Image description text"/>
```

**Attributes**: url (required; the system downloads and uploads it automatically), width, height, align (left/center/right), caption

**Note**: using the `token` attribute directly (for example `<image token="xxx"/>`) is not supported; only the URL form is. The system automatically downloads the image and uploads it to Lark.

PNG/JPG/GIF/WebP/BMP supported, 10MB maximum

**Choosing how to insert images/files**:
- **You have a publicly accessible image URL** → use `<image url="..."/>` directly in the markdown of `docs +create` / `docs +update` to do it in one step
- **Local image or file** → first create or update the document text with `docs +create` / `docs +update`, then append the local image or file to the end of the document with `lark-doc-media-insert` (docs +media-insert)

### Files

```html
<file url="https://example.com/document.pdf" name="document.pdf" view-type="1"/>
```

**Attributes**:
- url (file URL, required; the system downloads and uploads it automatically)
- name (file name, required)
- view-type (1=card view, 2=preview view, optional)

**Note**: using the `token` attribute directly (for example `<file token="xxx"/>`) is not supported

### Whiteboards

To create a blank whiteboard, write `<whiteboard type="blank"></whiteboard>` directly in the markdown.

Examples of natural-language requests:
- "Create a document with one blank whiteboard"
- "Create a document and put two blank whiteboards in it"

```bash
# Create a document with one blank whiteboard
lark-cli docs +create --title "Blank whiteboard example" --markdown '<whiteboard type="blank"></whiteboard>'
```

```html
<whiteboard type="blank"></whiteboard>
```

To create several blank whiteboards at once, repeat the tag several times within the same markdown.

```html
<whiteboard type="blank"></whiteboard>
<whiteboard type="blank"></whiteboard>
```

#### Reading whiteboards

On read, a `<whiteboard>` tag is returned.

```html
<whiteboard token="xxx" align="center" width="800" height="600"/>
```

**Important notes**:
- To create a blank whiteboard, use `<whiteboard type="blank"></whiteboard>` as is
- On read you can get only the token; you can view the content with media-download, but you cannot read the internal content of the whiteboard directly
- Editing whiteboards: see [SKILL.md](../SKILL.md#important-note-whiteboard-editing)

### Base

```html
<bitable view="table"/>
<bitable view="kanban"/>
```

**Attributes**: view (table/kanban, default table)

**Note**: token is a read-only attribute and cannot be specified at creation. Only an empty Base can be created; add data manually after creating it.

### Chat cards (ChatCard)

```html
<chat-card id="oc_xxx" align="center"/>
```

**Attributes**: id (format oc_xxx, required), align (left/center/right)

### Embedded web pages (Iframe)

```html
<iframe url="https://example.com/survey?id=123" type="12"/>
```

**Attributes**: url (required), type (component type number, required)

**type enum values**: 1=Bilibili, 2=Xigua, 3=Youku, 4=Airtable, 5=Baidu Map, 6=Amap, 8=Figma, 9=Modao, 10=Canva, 11=CodePen, 12=Lark survey, 13=Jinshuju

**Important note**: only the web page types listed above are supported. For ordinary web page links, use the Markdown link format `[link text](URL)` instead.

### Link previews (LinkPreview)

```html
<link-preview url="message link" type="message"/>
```

Currently only message links are supported, and only for reading; creation is not supported

### Quote containers (QuoteContainer)

```html
<quote-container>
Quote container content
</quote-container>
```

Unlike the quote block, a quote container is a container type and can hold multiple child blocks

---

## Advanced feature blocks

### Spreadsheets (Sheet)

```html
<sheet rows="5" cols="5"/>
<sheet/>
```

**Attributes**: rows (number of rows, default 3, maximum 9), cols (number of columns, default 3)

**Note**: token is a read-only attribute and cannot be specified at creation. Only an empty spreadsheet can be created; after creating it, work with the data through the Sheet API.

### Read-only block types

The following block types support reading only; creation is not supported.

| Block type | Tag | Description |
|--------|------|------|
| Mind note | `<mindnote token="xxx"/>` | Only placeholder information is retrieved |
| Flowchart/UML | `<diagram type="1"/>` | type: 1=flowchart, 2=UML |
| AI template | `<ai-template/>` | Placeholder block with no content |

### Task blocks

```html
<task task-id="xxx" members="ou_123, ou_456" due="2025-01-01">Task title</task>
```

### Synced blocks

```html
<!-- Source synced block -->
<source-synced align="1">Child block content...</source-synced>

<!-- Reference synced block -->
<reference-synced source-block-id="xxx" source-document-id="yyy">Source content...</reference-synced>
```

### Document widgets (AddOns)

```html
<add-ons component-type-id="blk_xxx" record='{"key":"value"}'/>
```

### Wiki subpage list (SubPageList)

```html
<sub-page-list wiki="wiki_xxx"/>
```

Supported only when creating Wiki documents; the wiki token of the current page must be passed

### Agenda (Agenda)

```html
<agenda>
  <agenda-item>
    <agenda-title>Agenda title</agenda-title>
    <agenda-content>Agenda content</agenda-content>
  </agenda-item>
</agenda>
```

### OKR series

```html
<okr id="okr_xxx">
  <objective id="obj_1">
    <kr id="kr_1"/>
  </objective>
</okr>
```

Only creation with user_access_token is supported; detailed operations require the OKR API

---

## Mentions and references

### User mentions

```html
<mention-user id="ou_xxx"/>
```

**Attributes**: id (user open_id, format ou_xxx)

Do not write forms such as `@Alice` directly in a document; you must get the id of the user with search-user and use `mention-user`.

### Document mentions

```html
<mention-doc token="doxcnXXX" type="docx">Document title</mention-doc>
```

**Attributes**: token (document token), type (docx/sheet/bitable)

---

## Dates and times

### Date reminders (Reminder)

```html
<reminder date="2025-12-31T18:00+08:00" notify="true" user-id="ou_xxx"/>
```

**Attributes**:
- date (required): `YYYY-MM-DDTHH:mm+HH:MM`, ISO 8601 with time zone offset
- notify (true/false): whether to send a notification
- user-id (required): user ID of the creator

---

## Math expressions

### Block equations (LaTeX)

````markdown
$$
\int_{0}^{\infty} e^{-x^2} dx = \frac{\sqrt{\pi}}{2}
$$
````

### Inline equations

```markdown
The Einstein equation: $E = mc^2$ (spaces required before and after the $, no spaces immediately inside)
```

---

## Writing guide

### Quick reference by situation

| Situation | Recommended component | Description |
|------|----------|------|
| Key notice/warning | Callout | Blue tip, yellow warning, red danger |
| Comparison/side-by-side | Grid columns | 2-3 columns work best; more prominent when used with Callout |
| Data summary | Table | Markdown if simple, lark-table for complex nesting |
| Step-by-step explanation | Ordered list | Sub-steps can be nested |
| Timeline/versions | Ordered list + bold dates | Suited to milestones and version history |
| Code display | Code block | State the language, add comments as appropriate |
| Knowledge card | Callout + emoji | Use for concept explanations and tips |
| Quoted explanation | Quote block > | Quoting source text or sayings |
| Term mapping | Two-column table | Chinese-English, abbreviation and full name, and so on |
| Architecture/process/organization/timeline/cause and effect | **Blank whiteboard** | Insert proactively and draw with lark-whiteboard (except when the user said text only, or for data-dense tables) |

---

## Best practices

- **Blank-line separation**: separate different block types with a blank line
- **Escape characters**: escape with `\` only when a character would trigger formatting. For example, to output a literal `*italic*`, write `\*italic\*`. Plain text such as `5 * 3`, `version~1.0` and `final_trajectory` usually needs no escaping
- **Images**: use a URL and the system downloads and uploads it automatically
- **Grid columns**: column widths must total 100
- **Choosing a table**: Markdown for simple data, `<lark-table>` for complex nesting
- **Mentions**: use `<mention-user>` for @users and `<mention-doc>` for @documents
- **Table of contents**: Lark generates it automatically, so there is no need to add one by hand

## See also

- [lark-doc-fetch](lark-doc-fetch.md) — fetch a document
- [lark-doc-update](lark-doc-update.md) — update a document
- [lark-doc-media-insert](lark-doc-media-insert.md) — insert images/files into a document
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
