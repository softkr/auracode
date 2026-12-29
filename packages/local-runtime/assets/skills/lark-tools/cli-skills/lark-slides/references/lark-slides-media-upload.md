
# slides +media-upload (upload a local image to Lark Slides)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Uploads a local image to the drive media library of a given presentation and returns a `file_token`. **Put the returned token into the slide XML as the value of `<img src="...">` and the image is displayed.**

## Commands

```bash
# Pass xml_presentation_id directly
lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation slidesXXXXXXXXXXXXXXXXXXXXXX

# Passing a slides URL also works
lark-cli slides +media-upload --as user \
  --file ./chart.png \
  --presentation "https://xxx.feishu.cn/slides/slidesXXXXXXXXXXXXXXXXXXXXXX"

# Pass a wiki URL (the CLI automatically resolves the real token with wiki.spaces.get_node and verifies obj_type=slides)
lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation "https://xxx.feishu.cn/wiki/wikcnXXXXXX"

# Preview (does not actually upload)
lark-cli slides +media-upload --file ./pic.png --presentation $PRES_ID --dry-run
```

## Return value

```json
{
  "file_token": "boxcnXXXXXXXXXXXXXXXXXXXXXX",
  "file_name": "pic.png",
  "size": 12345,
  "presentation_id": "slidesXXXXXXXXXXXXXXXXXXXXXX"
}
```

- **`file_token`**: write it into `<img src="...">`
- **`file_name` / `size`**: metadata of the uploaded file
- **`presentation_id`**: the resolved actual `xml_presentation_id` (the value changes after resolving a wiki URL)

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--file` | Yes | Local image path, **must be a relative path inside the CWD** (e.g. `./pic.png`). **Max 20 MB** (the slides upload API does not support chunked upload) |
| `--presentation` | Yes | `xml_presentation_id`, a `/slides/<token>` URL, or a `/wiki/<token>` URL |

> [!IMPORTANT]
> **Paths must be inside the CWD**: `--file /abs/path/x.png` or `--file ../up/x.png` is rejected by the CLI (`unsafe file path` error). If the assets are in another directory, `cd` there first, then run.

## Usage procedure

### Adding a new page with images to an existing PPT

```bash
# 1) Upload the image
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation $PRES_ID | jq -r .data.file_token)

# 2) Create the new page with the image using the file_token
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "{\"slide\":{\"content\":\"<slide xmlns=\\\"http://www.larkoffice.com/sml/2.0\\\"><data><img src=\\\"$TOKEN\\\" topLeftX=\\\"100\\\" topLeftY=\\\"100\\\" width=\\\"320\\\" height=\\\"180\\\"/></data></slide>\"}}"
```

### Creating a new PPT with images (the `@` placeholder of `+create --slides` is recommended, done in one step)

```bash
# No separate +media-upload needed; just write src="@<local path>"
lark-cli slides +create --as user --title "Image test" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><img src=\"@./pic.png\" topLeftX=\"100\" topLeftY=\"100\" width=\"320\" height=\"180\"/></data></slide>"
]'
```

For details, see the [+create document](lark-slides-create.md#local-images-path-placeholders).

### Adding an image to an existing page of an existing PPT (whole-page replacement)

> ⚠️ The slides XML API has no element-level editing interface (see core rule 7 in SKILL.md), so you cannot "stick one picture onto an existing slide"; you must **replace the whole page**: read the original slide → add `<img>` → insert the new page at the same position → delete the old page.

```bash
PRES_ID=xxx
TARGET_SLIDE_ID=yyy       # The page to add the image to

# 1) Upload the image to get the file_token
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png --presentation $PRES_ID | jq -r '.data.file_token')

# 2) Read the whole PPT and extract the complete XML of the target slide (keep every shape/line/img unchanged)
lark-cli slides xml_presentations get --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  | jq -r '.data.xml_presentation.content'

# 3) Assemble the new slide XML on the agent side: keep all existing elements unchanged + add one <img>
#    Key point: first look at topLeftX/Y/width/height of existing elements in the original <data>, and place <img> in a blank area

# 4) Create at the same position (before_slide_id = old slide_id)
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "$(jq -n --arg content "$NEW_XML" --arg before "$TARGET_SLIDE_ID" \
    '{slide:{content:$content}, before_slide_id:$before}')"

# 5) Delete the old page after create succeeds
lark-cli slides xml_presentation.slide delete --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\",\"slide_id\":\"$TARGET_SLIDE_ID\"}"
```

**Must follow**:

1. **Create first, then delete** —— if the order is reversed and create fails, the page is lost
2. **All elements of the original slide must be carried over unchanged** —— writing only the new `<img>` deletes all of the original title/body/shapes
3. **`before_slide_id=<old slide_id>` is required** —— without it the new page is appended at the end, scrambling page order
4. **Keep `<img>` coordinates clear of existing elements** —— first read the bbox of existing elements and pick a blank area. If there is not enough space, shrink/move existing elements, then place the image
5. **The `width:height` of `<img>` must still match the original ratio** —— a different ratio gets cropped. See the `<img>` description in [xml-schema-quick-ref.md](xml-schema-quick-ref.md)
6. **`slide_id` changes** —— the new page has a new ID, so tell the user if anything external depends on deep links

## How it works

`+media-upload` internally calls `POST /open-apis/drive/v1/medias/upload_all` (single upload, max 20 MB) with the following fixed values:

- `parent_type=slide_file` (the only value the slides backend accepts, verified by testing)
- `parent_node=<xml_presentation_id>`

**Do not try parent_type values such as `slides_image` or `slide_image`** — the backend returns 1061001 / 1061002 errors. This is a special convention of slides.

## Common errors

| Error code | Meaning | Solution |
|--------|------|----------|
| 1061002 | params error / unsupported parent_type | Do not assemble parent_type yourself with the native API; use `+media-upload` |
| 1061004 | forbidden: the current identity has no permission to edit the presentation | Confirm the current identity (user or bot) has edit permission on the target PPT. A common cause in bot mode: the PPT was not created by this bot — create a new one with `+create --as bot`, or authorize the bot with the user identity `lark-cli drive permission.members create --as user ...` |
| 1061044 | parent node not exist | The token given to `--presentation` is wrong or is not of the slides type |
| 403 | Insufficient permission | Check the `docs:document.media:upload` scope; a wiki URL also needs `wiki:node:read` |

## Related commands

- [+create](lark-slides-create.md) — create a new PPT (supports automatic upload of `@` placeholder images)
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) — create a slide page (put the file_token into the XML after getting it)
