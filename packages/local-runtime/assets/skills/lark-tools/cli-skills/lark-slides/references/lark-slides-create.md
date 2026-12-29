
# slides +create (create Lark Slides)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new Lark Slides presentation, optionally adding page content in one step.

## Commands

```bash
# Create an empty PPT
lark-cli slides +create --title "Project Report"

# Create a PPT + add slide pages
lark-cli slides +create --title "Project Report" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>Cover</p></content></shape></data></slide>",
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>Page 2</p></content></shape></data></slide>"
]'

# Create with the app identity (current user is authorized automatically)
lark-cli slides +create --title "Project Report" --as bot

# Preview (does not execute)
lark-cli slides +create --title "Project Report" --slides '[...]' --dry-run
```

## Return value

On successful execution, the tool returns a JSON object containing the following fields.

- **`xml_presentation_id`** (string): unique identifier of the presentation; this ID is needed when adding pages later
- **`title`** (string): presentation title
- **`url`** (string, optional): online link to the presentation. If returned, you must show it to the user (requires drive-related permission; if it cannot be obtained, this field is not returned)
- **`revision_id`** (integer): presentation version number
- **`slide_ids`** (string[], optional): returned only when `--slides` is passed; list of page IDs added successfully
- **`slides_added`** (integer, optional): returned only when `--slides` is passed; number of pages added successfully
- **`images_uploaded`** (integer, optional): returned only when `--slides` contains `@<local path>` placeholders; number of uploaded images after deduplication
- **`permission_grant`**(object, optional): returned only with `--as bot`; reports whether manage permission was automatically granted to the current CLI user

> [!IMPORTANT]
> When `--slides` is not passed, `slides +create` only creates an empty presentation. After creation, slide content must be added page by page with `xml_presentation.slide create`.
>
> When `--slides` is passed, the CLI first creates an empty presentation, then calls `xml_presentation.slide create` page by page to add pages. If adding any page fails, the CLI stops with an error, and the presentation already created and the pages already added are kept.
>
> If the presentation is **created with the app identity (bot)**, such as `lark-cli slides +create --as bot`, the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on the presentation**.
>
> When creating with app identity, the result additionally returns a `permission_grant` field that states the authorization result explicitly.
> - `status = granted`: the current CLI user has received manage permission on the presentation
> - `status = skipped`: there is no usable current user `open_id` locally, so no automatic authorization is performed
> - `status = failed`: the presentation was created, but automatically authorizing the user failed
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--title` | No | Presentation title (defaults to "Untitled" if not passed) |
| `--slides` | No | JSON array of slide content, each element being one `<slide>` XML string (up to 10; for more than 10 pages, first create an empty PPT with `+create`, then add page by page with `xml_presentation.slide create`) |

## `--slides` parameter format

```json
[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...page 1 XML...</slide>",
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...page 2 XML...</slide>"
]
```

A JSON string array; each element is the complete XML of one slide page. The CLI internally wraps it into the `{"slide": {"content": "..."}}` format the API requires and calls page by page.

### Local images: `@<path>` placeholders

If the `src` attribute of an `<img>` element starts with `@`, the CLI treats it as a local file path, uploads it automatically to the current presentation, and replaces the placeholder with the returned `file_token`.

```bash
lark-cli slides +create --as user --title "Image test" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><img src=\"@./assets/chart.png\" topLeftX=\"100\" topLeftY=\"100\" width=\"320\" height=\"180\"/></data></slide>"
]'
```

Behavior:

- Paths are resolved against the **current working directory** (CWD) and **must be relative paths inside the CWD** (e.g. `./pic.png`, `./assets/x.png`)
- The same image referenced multiple times is **uploaded only once** (deduplicated by path)
- A `src` that does not start with `@` is kept as is, but **only a `file_token` obtained with `slides +media-upload` may be used**. **External http(s) link URLs are forbidden**: the Lark slides renderer does not proxy external images, so an external src usually shows as a broken image. To use a web image, you must first download it into the CWD and then go through the upload procedure
- A single image is limited to 20 MB (the slides upload API does not support chunked upload)
- The validation stage checks that every placeholder file exists and checks its size. A missing or oversized file errors out immediately, and no empty PPT is created as a stub
- Executed in this order: create empty PPT → upload all images → replace tokens → create slides page by page

> [!IMPORTANT]
> **Paths must be inside the CWD**: paths such as `@/abs/path/x.png` or `@../up/x.png` are rejected by the CLI (`unsafe file path` error). If the assets are in another directory, `cd` there first, then run.

### Adding a new page with images to an existing PPT

`+create --slides` uses `@` placeholders only when creating a new PPT. Adding a new page with images to an existing PPT takes two steps (the CLI does not wrap this combination):

```bash
# 1) Upload the image
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png --presentation $PRES_ID | jq -r .data.file_token)

# 2) Create the new page with the image using the returned file_token
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "{\"slide\":{\"content\":\"<slide xmlns=\\\"http://www.larkoffice.com/sml/2.0\\\"><data><img src=\\\"$TOKEN\\\" topLeftX=\\\"100\\\" topLeftY=\\\"100\\\" width=\\\"200\\\" height=\\\"200\\\"/></data></slide>\"}}"
```

## Next steps after creation

If you did not use `--slides`, use the `xml_presentation_id` returned by `slides +create` for subsequent operations:

```bash
# Step 1: Create an empty PPT
PRES_ID=$(lark-cli slides +create --title "Project Report" | jq -r '.data.xml_presentation_id')

# Step 2: Add pages (use the returned xml_presentation_id)
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data '{
    "slide": {
      "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...</slide>"
    }
  }'
```

## Common errors

| Error code | Meaning | Solution |
|--------|------|----------|
| 400 | Parameter error | Check that the parameter format is correct |
| 403 | Insufficient permission | Check that you have the `slides:presentation:create` and `slides:presentation:write_only` scopes |

## Related commands

- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) — add a slide page
- [xml_presentations get](lark-slides-xml-presentations-get.md) — read PPT content
