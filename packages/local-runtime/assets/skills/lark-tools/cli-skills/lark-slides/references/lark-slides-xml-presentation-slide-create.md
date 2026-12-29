# lark-slides xml_presentation.slide create

## Purpose

Creates a new slide page in a given XML presentation, usually used to fill in content page by page in an empty PPT created with `slides +create`.

## Commands

```bash
lark-cli slides xml_presentation.slide create --as user --params '<json_params>' --data '<json_data>'
```

## Parameter description

| Parameter | Type | Required | Description |
|------|------|------|------|
| `--params` | JSON string | Yes | Path parameters and query parameters |
| `--data` | JSON string | Yes | Request body containing the new page content |

### params JSON structure

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "revision_id": -1,
  "tid": "idMock"
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `xml_presentation_id` | string | Yes | Unique identifier of the target presentation |
| `revision_id` | integer | No | Presentation version number; `-1` means the latest version |
| `tid` | string | No | Transaction ID of the lock |

### data JSON structure

```json
{
  "slide": {
    "slide_id": "slide_example_id",
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...</slide>"
  },
  "before_slide_id": "slide_before_target"
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `slide.slide_id` | string | No | Slide page short ID |
| `slide.content` | string | No | XML content of the new slide |
| `before_slide_id` | string | No | Insert before the specified page |

## slide XML structure

`slide.content` is a complete `<slide>` element that follows the SML 2.0 Schema:

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>Title</p>
      </content>
    </shape>
  </data>
</slide>
```

For the detailed format, see [xml-format-guide.md](xml-format-guide.md) and [xml-schema-quick-ref.md](xml-schema-quick-ref.md).

## Usage examples

### Add a slide at the end

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>New page title</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"180\"><content textType=\"body\"><p>Content text</p></content></shape></data></slide>"
  }
}'
```

### Insert a slide before a given page

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>Inserted title page</p></content></shape></data></slide>"
  },
  "before_slide_id": "slide_before_target"
}'
```

### Slide with shape elements

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"520\" height=\"120\"><content textType=\"title\"><p>Data display</p></content></shape><shape type=\"rect\" topLeftX=\"700\" topLeftY=\"100\" width=\"200\" height=\"150\"><fill><fillColor color=\"rgb(100, 149, 237)\"/></fill></shape></data></slide>"
  }
}'
```

### Read XML from a file

```bash
# First create the slide.xml file
cat > slide.xml << 'EOF'
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>Loaded from a file</p>
      </content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="200" width="800" height="180">
      <content textType="body">
        <p>This is slide content read from a file</p>
      </content>
    </shape>
  </data>
</slide>
EOF

# Then create the slide
lark-cli slides xml_presentation.slide create --as user \
  --params '{"xml_presentation_id":"slides_example_presentation_id"}' \
  --data "$(jq -n --arg content "$(cat slide.xml)" '{slide:{content:$content}}')"
```

## Return value

On success, returns information about the created slide:

```json
{
  "slide_id": "slide_example_id",
  "revision_id": 100
}
```

### Return field description

| Field | Type | Description |
|------|------|------|
| `slide_id` | string | Unique identifier of the new slide |
| `revision_id` | integer | Latest version number of the presentation |

## Child elements available in the slide element

| Element | Description |
|------|------|
| `<style>` | Page style (background fill) |
| `<data>` | Container for graphic elements (shape, img, table, chart, etc.) |
| `<note>` | Speaker notes |

> [!IMPORTANT]
> **Local images must be uploaded first**: `xml_presentation.slide.create` does not recognize the `@./local.png` placeholder (that is a convenience syntax of `+create --slides`). When calling this API directly to add a new page with images, you must first get a `file_token` with [`slides +media-upload`](lark-slides-media-upload.md) and write it into `<img src="<file_token>">`.
>
> If you are building a PPT with images from scratch, it is **strongly recommended** to do it in one step with [`slides +create --slides '[...]'`](lark-slides-create.md#local-images-path-placeholders) (automatic upload + token replacement).

## Common errors

| Error code | Meaning | Solution |
|--------|------|----------|
| 404 | Presentation does not exist | Check that `xml_presentation_id` is correct |
| 400 | XML format error | Check that `slide.content` is a complete `<slide>` element |
| 400 | Request body structure error | Check that it is wrapped with `slide.content` and `before_slide_id` |
| 403 | Insufficient permission | Check that you have the `slides:presentation:update` or `slides:presentation:write_only` scope |

## Notes

1. **Required before executing**: check the latest parameter structure with `lark-cli schema slides.xml_presentation.slide.create`
2. **slide.content format**: it must be a complete `<slide>` element, not the whole presentation
3. **Namespace recommendation**: the protocol-standard form should include `xmlns`, as in `<slide xmlns="http://www.larkoffice.com/sml/2.0">`. The current server implementation may accept input without `xmlns`, but the protocol does not guarantee it
4. **How to write fill / border**: use `<fill><fillColor color="..."/></fill>` for color fill; borders usually use `<border color="..." width="2"/>`
5. **Insert position**: specify the insert target with `before_slide_id`, not `position`
6. **JSON escaping**: if you inline XML directly, double quotes must be escaped correctly
7. **Recommendation**: first get the existing structure with `xml_presentations.get`, then add the new page

## Batch adding recommendations

If you need to add several slides, it is recommended to decide the `before_slide_id` for each page first, or add them one by one in final order:

```bash
#!/bin/bash

PRESENTATION_ID="slides_example_presentation_id"

declare -a slides=(
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>Page 1</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>Page 2</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>Page 3</p></content></shape></data></slide>'
)

for slide_xml in "${slides[@]}"; do
  payload=$(jq -n --arg content "$slide_xml" '{slide:{content:$content}}')
  lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data "$payload"
done
```

## Related commands

- [slides +create](lark-slides-create.md) - create an empty PPT
- [xml_presentations get](lark-slides-xml-presentations-get.md) - read PPT content
- [xml_presentation.slide delete](lark-slides-xml-presentation-slide-delete.md) - delete a slide page
- [xml-format-guide.md](xml-format-guide.md) - detailed XML format specification
- [xml-schema-quick-ref.md](xml-schema-quick-ref.md) - Schema quick reference
