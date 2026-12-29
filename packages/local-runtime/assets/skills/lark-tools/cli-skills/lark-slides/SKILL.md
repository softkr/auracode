---
name: lark-slides
version: 1.0.0
description: "Lark Slides: read and manage PPT pages in XML format. Prefer `+create` for creating presentations; the XML API is mainly used to read the full information of a PPT and to create and delete slide pages. Use when the user needs to create a PPT, read PPT content, or manage slide pages."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli slides --help"
---

# slides (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

**CRITICAL — before generating any XML, you MUST first read [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md) with the Read tool. Guessing the XML structure from memory is forbidden.**

## Identity selection

Lark slides are usually content resources owned by the user. For slides operations, **prefer explicitly running with `--as user` (user identity) by default**, and always specify the identity explicitly.

- **`--as user` (recommended)**: create, read and manage presentations as the currently logged-in user. Complete user authorization before executing:

```bash
lark-cli auth login --recommend     # Get the full recommended scope set (common domains including slides) in one go
```

- **`--as bot`**: use only when the user explicitly asks to operate with the app identity, or when the bot needs to own/create the resource. When using the bot identity, additionally confirm that the bot actually has access to the target presentation.

**Execution rules**:

1. Creating, reading, adding/deleting slides, and continuing to edit an existing PPT from a link the user gave all default to `--as user` first.
2. If insufficient permission appears, first check whether the bot identity is being used by mistake; do not fall back to bot by default.
3. Switch to `--as bot` only when the user explicitly asks to "operate with the app identity / bot identity", or the current workflow is one where the bot creates the resource and then grants collaboration permission.

## Quick start

Create a PPT with page content in one command (recommended):

```bash
lark-cli slides +create --title "Presentation title" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><style><fill><fillColor color=\"rgb(245,245,245)\"/></fill></style><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"100\"><content textType=\"title\"><p>Page title</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"200\"><content textType=\"body\"><p>Body content</p><ul><li><p>Point 1</p></li><li><p>Point 2</p></li></ul></content></shape></data></slide>"
]'
```

You can also do it in two steps (create an empty PPT first, then add pages one by one). See the [+create reference document](references/lark-slides-create.md).

> The above is a minimal working example. For richer page effects (gradient backgrounds, cards, charts, tables, etc.), see the Workflow and XML templates below.

## Required before executing

> **Important**: `references/slides_xml_schema_definition.xml` is the only correct source of the XML protocol for this skill. The other md files are only summaries of it and of the CLI schema.

### Must read (before every creation)

| Document | Description |
|------|------|
| [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md) | **Quick reference for XML elements and attributes, must read** |

### Optional reading (consult when needed)

| Situation | Document |
|------|------|
| When you need to know the detailed XML structure | [xml-format-guide.md](references/xml-format-guide.md) |
| When you need CLI call examples | [examples.md](references/examples.md) |
| When you need to reference the XML of a real PPT | [slides_demo.xml](references/slides_demo.xml) |
| When you need complex elements such as table/chart | [slides_xml_schema_definition.xml](references/slides_xml_schema_definition.xml) (full Schema) |
| When you need the detailed parameters of a specific command | The reference document for that command (see the reference documents section below) |

## Workflow

> **This is a presentation, not a document.** Each slide is an independent visual screen, so keep information density low and lay it out with whitespace.

```text
Step 1: Clarify requirements & read the knowledge
  - Clarify user requirements: topic, audience, page count, style preference
  - If the user has no clear style, recommend one based on the topic (see the style decision table below)
  - Read the XML Schema references:
    · xml-schema-quick-ref.md — quick reference for elements and attributes
    · xml-format-guide.md — detailed structure and examples
    · slides_demo.xml — real XML example

Step 2: Generate outline → user confirmation → create
  - Produce a structured outline (title + key points + layout description per page) and have the user confirm it
  - 10 pages or fewer: create the PPT and add all pages in one step with slides +create --slides '[...]'
  - More than 10 pages: first create an empty PPT with `slides +create`, then add pages one by one with `xml_presentation.slide.create`
  - With local images:
    · Creating a new PPT with images —— write <img src="@./pic.png" .../> in the slide XML,
      +create uploads automatically and replaces it with the file_token (see lark-slides-create.md)
    · Adding a new page with images to an existing PPT —— first `slides +media-upload --file ./pic.png --presentation $PID`
      to get the file_token, then put it in the slide XML and call xml_presentation.slide.create
    · Adding an image to an existing page —— the XML API has no element-level editing, so the whole page must be replaced. For the mandatory rules and procedure, see the "Adding an image to an existing page of an existing PPT" section below
    · Paths must be relative paths inside the CWD (e.g. ./pic.png or ./assets/x.png).
      Absolute paths are rejected by the CLI, so cd into the directory with the assets first, then run
  - Each slide needs complete XML: background, text, shapes, color scheme
  - For complex elements (table, chart), refer to the XSD itself

Step 3: Review & deliver
  - After creation, read the full XML with xml_presentations.get and check:
    · Is the page count right? Is the content of every page complete?
    · Is the color scheme consistent? Is the font size hierarchy appropriate?
  - If there is a problem → delete the problem page with xml_presentation.slide.delete and create it again
  - If there is no problem → deliver: tell the user the presentation ID and how to access it
```

### jq command templates (use when editing an existing PPT)

When creating a new PPT, `+create --slides` is recommended. The jq templates below are for adding pages to an existing presentation, and spare you from escaping double quotes by hand.

```bash
# Append at the end
lark-cli slides xml_presentation.slide create \
  --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content '<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="BACKGROUND_COLOR"/></fill></style>
  <data>
    Place elements such as shape, line, table, chart here
  </data>
</slide>' '{slide:{content:$content}}')"

# Insert before a given page: before_slide_id must be in the --data body, at the same level as slide
# ⚠️ Do not put before_slide_id in --params —— the CLI silently sends it as an unknown query parameter, the server ignores it, and the new page lands at the end
lark-cli slides xml_presentation.slide create \
  --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content '<slide ...>...</slide>' --arg before 'TARGET_SLIDE_ID' \
    '{slide:{content:$content}, before_slide_id:$before}')"
```

### Adding an image to an existing page of an existing PPT (whole-page replacement)

The XML API has no element-level editing interface (see core rule 7). The only way to add an image to a particular page is to **replace the whole page**: read the original slide → add `<img>` → create the new page at the same position → delete the old page.

**4 mandatory rules**:

1. **Create first, then delete** —— if the order is reversed and create fails, the page is lost
2. **All elements of the original slide must be carried over unchanged into the new XML** (title, body, shapes, existing img) —— writing only the new `<img>` deletes all other content of the original page
3. **`before_slide_id=<old slide_id>` is required and must go in the `--data` body** (at the same level as `slide`). **It cannot go in `--params`** —— `--params` accepts only path/query parameters, so a body field placed there is silently sent by the CLI as an unknown query parameter, the server ignores it, and the new page is appended at the end, scrambling page order. Correct shape: `--data '{"slide":{"content":"..."},"before_slide_id":"<old slide_id>"}'`
4. **Keep the coordinates of the new `<img>` clear of existing elements** —— read `topLeftX/Y/width/height` of the elements in the original `<data>` and pick a blank area; if there is not enough space, shrink/move existing elements first, then place the image

For the full bash template and `+media-upload` parameters, see the [+media-upload document](references/lark-slides-media-upload.md).

### Style quick decision table

> **Note**: gradient colors must use the `rgba()` format with percentage stops, e.g. `linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)`. Using `rgb()` or omitting stops makes the server fall back to white.

| Situation/topic | Recommended style | Background | Primary color | Text color |
|----------|---------|------|------|-------|
| Tech/AI/product | Dark tech style | Deep blue gradient `linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)` | Blue family `rgb(59,130,246)` | White |
| Business report/quarterly review | Light business style | Light gray `rgb(248,250,252)` | Deep blue `rgb(30,60,114)` | Dark gray `rgb(30,41,59)` |
| Education/training | Fresh and bright style | White `rgb(255,255,255)` | Green family `rgb(34,197,94)` | Dark gray `rgb(51,65,85)` |
| Creative/design | Vivid gradient style | Purple-pink gradient `linear-gradient(135deg,rgba(88,28,135,1) 0%,rgba(190,24,93,1) 100%)` | Pink-purple family | White |
| Weekly report/routine report | Clean professional style | Light gray `rgb(248,250,252)` + color gradient bar at the top | Blue `rgb(59,130,246)` | Dark `rgb(15,23,42)` |
| Not specified by the user | Default to clean professional style | Same as above | Same as above | Same as above |

### Page layout suggestions

| Page type | Layout points |
|---------|---------|
| Cover | Centered large title + subtitle + footer info, gradient or dark background |
| Data overview | Metric cards in a horizontal row (rect background + large number + small caption), list or chart below |
| Content page | Vertical line accent on the left + title, columns or list below |
| Comparison/table page | table element or side-by-side cards, header with dark background and white text |
| Chart page | chart element (column/line/pie) with text explanation |
| Closing page | Centered thank-you message + accent line, style echoing the cover |

### Outline template

When producing an outline, use the following format and have the user confirm it:

```text
[PPT title] — [positioning description], for [target audience]

Page structure (N pages):
1. Cover: [title copy]
2. [Page topic]: [point 1], [point 2], [point 3]
3. [Page topic]: [point description]
...
N. Closing page: [closing copy]

Style: [color scheme], [layout style]
```

### Common Slide XML templates

Templates you can copy and use directly (cover, content page, data card page, closing page): [slide-templates.md](references/slide-templates.md)

---

## Core concepts

### URL formats and Tokens

| URL format | Example | Token type | Handling |
|----------|------|-----------|----------|
| `/slides/` | `https://example.larkoffice.com/slides/xxxxxxxxxxxxx` | `xml_presentation_id` | Use the token in the URL path directly as `xml_presentation_id` |
| `/wiki/` | `https://example.larkoffice.com/wiki/wikcnxxxxxxxxx` | `wiki_token` | ⚠️ **Cannot be used directly**; you must query first to get the real `obj_token` |

### Special handling of Wiki links (key!)

A wiki link (`/wiki/TOKEN`) may point to various document types such as cloud documents, spreadsheets or slides. **You must not assume the token in the URL is the `xml_presentation_id`**; first query the actual type and actual token.

#### Handling procedure

1. **Query node information with `wiki.spaces.get_node`**
   ```bash
   lark-cli wiki spaces get_node --as user --params '{"token":"wiki_token"}'
   ```

2. **Extract the key information from the returned result**
   - `node.obj_type`: document type, `slides` for slides
   - `node.obj_token`: **the actual presentation token** (used for subsequent operations)
   - `node.title`: document title

3. **After confirming `obj_type` is `slides`, use `obj_token` as `xml_presentation_id`**

#### Query example

```bash
# Query a wiki node
lark-cli wiki spaces get_node --as user --params '{"token":"wikcnxxxxxxxxx"}'
```

Example of the returned result:
```json
{
   "node": {
      "obj_type": "slides",
      "obj_token": "xxxxxxxxxxxx",
      "title": "2026 Product Annual Review",
      "node_type": "origin",
      "space_id": "1234567890"
   }
}
```

```bash
# Read the slide content with obj_token
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"xxxxxxxxxxxx"}'
```

### Resource relationships

```text
Wiki Space (knowledge space)
└── Wiki Node (wiki node, obj_type: slides)
    └── obj_token → xml_presentation_id

Slides (presentation)
├── xml_presentation_id (unique presentation identifier)
├── revision_id (version number)
└── Slide (slide page)
    └── slide_id (unique page identifier)
```

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper for common operations (`lark-cli slides +<verb> [flags]`). Prefer the Shortcut for operations that have one.

| Shortcut | Description |
|----------|------|
| [`+create`](references/lark-slides-create.md) | Create a PPT (optionally add pages in one go with `--slides`, supports automatic upload of `<img src="@./local.png">` placeholders), bot mode grants permission automatically |
| [`+media-upload`](references/lark-slides-media-upload.md) | Upload a local image to a given presentation and return a `file_token` (used as `<img src="...">`), max 20 MB |

## API Resources

```bash
lark-cli schema slides.<resource>.<method>    # You must check the parameter structure before calling the API
lark-cli slides <resource> <method> [flags]  # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### xml_presentations

  - `get` — read the full information of a ppt, returned in xml format

### xml_presentation.slide

  - `create` — create a page in the specified xml presentation
  - `delete` — delete a page of the specified xml presentation

## Key rules

1. **Outline first, then act**: before creating a PPT, produce an outline and have the user confirm it, to avoid rework
2. **Creation flow**: for 10 pages or fewer, one-step creation with `slides +create --slides '[...]'` is recommended. Above 10 pages, first create an empty PPT with `slides +create`, then add pages one by one with `xml_presentation.slide.create`
3. **The only direct children of `<slide>` are `<style>`, `<data>`, `<note>`**: text and shapes must go inside `<data>`
4. **Text is expressed through `<content>`**: you must use `<content><p>...</p></content>`; text cannot be written directly inside a shape
5. **Save key IDs**: subsequent operations need `xml_presentation_id`, `slide_id`, `revision_id`
6. **Delete with care**: deletion is irreversible, and at least one slide page must remain
7. **No element-level editing**: the Lark slides XML API has only slide-level `create` / `delete` and **no interface to update the coordinates or size of an individual shape/img**. Do not promise the user "fine-tuning coordinates/size" or "nudging this picture". The only way to change something is to rebuild the whole page (read with `xml_presentations.get` → modify the XML → delete the old page with `slide.delete` + create a new one with `slide.create`), and `slide_id` will change and the page is appended at the end by default (`before_slide_id` is needed to keep the original position). Before rebuilding a whole page, you must tell the user the cost and get confirmation
8. **`<img src>` accepts only a `file_token` uploaded to Lark drive; external http(s) link URLs are forbidden**: the Lark slides renderer does not proxy external images, so an external src usually does not display in the PPT or shows as a broken image. The procedure must be "save the image locally → upload with `slides +media-upload`, or auto-upload via the `@./path` placeholder of `+create --slides` → get the `file_token` and write it into `<img src>`". If the user gives a web image link, first save it inside the CWD with `curl`/download and then follow the upload procedure; do not put the external URL straight into `src`. **Images are limited to 20 MB** (the slides upload API does not support chunked upload).

## Permission table

| Method | Required scope |
|------|-----------|
| `slides +create` | `slides:presentation:create`, `slides:presentation:write_only` (`docs:document.media:upload` is also needed when there are `@` placeholders) |
| `slides +media-upload` | `docs:document.media:upload` (resolving a wiki URL also needs `wiki:node:read`) |
| `xml_presentations.get` | `slides:presentation:read` |
| `xml_presentation.slide.create` | `slides:presentation:update` or `slides:presentation:write_only` |
| `xml_presentation.slide.delete` | `slides:presentation:update` or `slides:presentation:write_only` |

## Common errors quick reference

| Error code | Meaning | Solution |
|--------|------|----------|
| 400 | XML format error | Check the XML syntax and make sure tags are closed |
| 400 | create content exceeds the supported range | `xml_presentations.create` is only for creating an empty PPT, so do not pass full slide content here |
| 400 | Request wrapping error | Check that `--data` passes `xml_presentation.content` or `slide.content` according to the schema |
| 404 | Presentation does not exist | Check that `xml_presentation_id` is correct |
| 404 | Slide does not exist | Check that `slide_id` is correct |
| 403 | Insufficient permission | Check that you have the corresponding scope |
| 400 | The only slide cannot be deleted | A presentation must keep at least one slide page |
| 1061002 | params error (during media upload) | Use `slides +media-upload` and do not hand-assemble the native `medias/upload_all`; the only `parent_type` usable for slides is `slide_file` |
| 1061004 | forbidden: the current identity has no permission to edit the presentation | Confirm the user/bot has edit permission on the target PPT. A common bot case is a PPT that this bot did not create; get authorization first or create a new one with `+create --as bot` |
| validation: unsafe file path | An absolute path or parent path was given to `--file` | `--file` must be a relative path inside the CWD. `cd` to the asset directory first, then run |

## Self-check before creation

Before generating the XML page by page, quickly check:

- [ ] Is a background color/gradient set on every page? Is the style consistent with the whole?
- [ ] Titles in large type (28-48), body in small type (13-16), with a clear hierarchy?
- [ ] Are colors of same-kind elements consistent? (e.g. all metric cards in the same color family, all body text in the same color)
- [ ] Do the colors of decorative elements (dividers, color blocks, vertical lines) harmonize with the primary color?
- [ ] Are text boxes large enough to hold the content? (width × height)
- [ ] Is the `type` of each shape correct? (`text` for text boxes, `rect` for decoration)
- [ ] Are all XML tags closed correctly? Are special characters (`&`, `<`, `>`) escaped?

## Symptom → fix table

| Visible problem | What to change |
|-----------|--------|
| Text is cut off or not fully visible | Increase the `width` or `height` of the shape |
| Elements overlap | Adjust `topLeftX`/`topLeftY` to space them apart |
| Large blank areas on the page | Reduce element spacing or add more content |
| Text color and background color are too similar | Light text on dark backgrounds, dark text on light backgrounds |
| Table column widths are unsuitable | Adjust the `width` values of `col` in `colgroup` |
| Chart does not display | Check that both `chartPlotArea` and `chartData` are included and that the `dim1`/`dim2` data counts match |
| Part of an image is cut off | `width`/`height` of `<img>` are the post-crop size, and it is cropped automatically if the ratio differs from the original. To show the whole image, match `width:height` to the original ratio |
| After adding an image to an existing page, the original text/shapes disappeared | When replacing a whole page, all `<data>` elements of the original slide must be carried over unchanged; do not write only the new `<img>` |
| Gradient background turns white | Gradients require the `rgba()` format + percentage stops, e.g. `linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)`. Using `rgb()` or omitting stops falls back to white |
| Gradient direction is wrong | Adjust the angle of `linear-gradient` (`90deg` horizontal, `180deg` vertical, `135deg` diagonal) |
| Overall style is inconsistent | Use the same background for the cover and closing pages, and keep the color scheme and font size system consistent across content pages |
| API returns 400 | Check the XML syntax: tag closing, attribute quotes, special character escaping |
| API returns 3350001 | `xml_presentation_id` was not created with `xml_presentations.create`, or the token is incorrect |
| Image does not display / `<img src>` is still `@path` | `@` placeholders are **replaced only in `+create --slides`**. When calling `xml_presentation.slide.create` directly, you must first get a `file_token` with `+media-upload` and write it into src |
| 1061002 params error on image upload | `parent_type` must be `slide_file` (the only value slides accepts). Do not hand-assemble; use `slides +media-upload` |

## Reference documents

| Document | Description |
|------|------|
| [lark-slides-create.md](references/lark-slides-create.md) | **+create Shortcut: create a PPT (add pages in one go with `--slides`, supports automatic upload of `@` placeholder images)** |
| [lark-slides-media-upload.md](references/lark-slides-media-upload.md) | **+media-upload Shortcut: upload a local image and return a `file_token`** |
| [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md) | **Condensed XML Schema quick reference (must read)** |
| [slide-templates.md](references/slide-templates.md) | Copyable Slide XML templates |
| [xml-format-guide.md](references/xml-format-guide.md) | Detailed XML structure and examples |
| [examples.md](references/examples.md) | CLI call examples |
| [slides_demo.xml](references/slides_demo.xml) | Full XML of a real PPT |
| [slides_xml_schema_definition.xml](references/slides_xml_schema_definition.xml) | **Full Schema definition** (the only protocol authority) |
| [lark-slides-xml-presentations-create.md](references/lark-slides-xml-presentations-create.md) | Details of the command that creates an empty PPT |
| [lark-slides-xml-presentations-get.md](references/lark-slides-xml-presentations-get.md) | Details of the PPT read command |
| [lark-slides-xml-presentation-slide-create.md](references/lark-slides-xml-presentation-slide-create.md) | Details of the add-slide command |
| [lark-slides-xml-presentation-slide-delete.md](references/lark-slides-xml-presentation-slide-delete.md) | Details of the delete-slide command |

> **Note**: if the md content differs from `slides_xml_schema_definition.xml` or from the output of `lark-cli schema slides.<resource>.<method>`, the latter two take precedence.
