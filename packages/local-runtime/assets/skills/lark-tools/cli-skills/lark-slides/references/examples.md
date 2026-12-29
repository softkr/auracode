# Full operation examples

This document provides call examples consistent with the CLI schema; all XML content follows [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml).

> **Important**: when creating a PPT, prefer `slides +create`, and add the actual page content one page at a time with `xml_presentation.slide.create`.

## Contents

- [Example 1: Create an empty presentation with a Shortcut](#example-1-create-an-empty-presentation-with-a-shortcut)
- [Example 2: Add the first page after creation](#example-2-add-the-first-page-after-creation)
- [Example 3: Read XML content](#example-3-read-xml-content)
- [Example 4: Insert a new slide before a given page](#example-4-insert-a-new-slide-before-a-given-page)
- [Example 5: Delete a slide](#example-5-delete-a-slide)
- [Example 6: Read XML from a file and add a page](#example-6-read-xml-from-a-file-and-add-a-page)

## Example 1: Create an empty presentation with a Shortcut

```bash
lark-cli slides +create --title "Project Report"
```

Expected return structure:

```json
{
  "data": {
    "xml_presentation_id": "slides_example_presentation_id",
    "title": "Project Report",
    "revision_id": 1
  }
}
```

## Example 2: Add the first page after creation

```bash
PRESENTATION_ID=$(lark-cli slides +create --title "Quarterly Retrospective" | jq -r '.data.xml_presentation_id')

lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><style><fill><fillColor color=\"rgb(245, 245, 245)\"/></fill></style><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"72\" width=\"760\" height=\"90\"><content textType=\"title\"><p>2024 Q3 Quarterly Retrospective</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"190\" width=\"520\" height=\"220\"><content textType=\"body\"><p>Key conclusions</p><ul><li><p>Revenue grew 30%</p></li><li><p>All key projects launched</p></li><li><p>User satisfaction keeps rising</p></li></ul></content></shape><shape type=\"rect\" topLeftX=\"660\" topLeftY=\"180\" width=\"180\" height=\"140\"><fill><fillColor color=\"rgba(100, 149, 237, 0.25)\"/></fill><border color=\"rgb(100, 149, 237)\" width=\"2\"/></shape></data><note><content textType=\"body\"><p>When presenting, give the conclusion first, then add the data.</p></content></note></slide>"
  }
}'
```

## Example 3: Read XML content

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}'
```

Extract the XML content:

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' | jq -r '.xml_presentation.content'
```

Expected return structure:

```json
{
  "xml_presentation": {
    "presentation_id": "slides_example_presentation_id",
    "revision_id": 3,
    "content": "<presentation xmlns=\"http://www.larkoffice.com/sml/2.0\" height=\"540\" width=\"960\">...</presentation>"
  }
}
```

## Example 4: Insert a new slide before a given page

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>Added page</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"180\"><content textType=\"body\"><p>This is the body of the added page.</p></content></shape></data></slide>"
  },
  "before_slide_id": "sld_before_target"
}'
```

Expected return structure:

```json
{
  "slide_id": "slide_example_id",
  "revision_id": 100
}
```

## Example 5: Delete a slide

```bash
lark-cli slides xml_presentation.slide delete --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id"
}'
```

Expected return structure:

```json
{
  "revision_id": 101
}
```

## Example 6: Read XML from a file and add a page

First prepare `slide.xml`:

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>Loaded from a file</p>
      </content>
    </shape>
  </data>
</slide>
```

First create a presentation:

```bash
PRESENTATION_ID=$(lark-cli slides +create --title "Add page from file" | jq -r '.data.xml_presentation_id')
```

Then assemble the request body with `jq` and add the page from the file:

```bash
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" \
  --data "$(jq -n --arg content "$(cat slide.xml)" '{slide:{content:$content}}')"
```

## Common handling techniques

### Get the latest revision_id

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' | jq -r '.xml_presentation.revision_id'
```

### Insert multiple pages in batch

```bash
#!/bin/bash

PRESENTATION_ID="slides_example_presentation_id"

slides=(
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>Page 1</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>Page 2</p></content></shape></data></slide>'
)

for slide_xml in "${slides[@]}"; do
  payload=$(jq -n --arg content "$slide_xml" '{slide:{content:$content}}')
  lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data "$payload"
done
```

### Check basic XML syntax locally

```bash
xmllint --noout presentation.xml
```

### Real examples

- [slides_demo.xml](slides_demo.xml) provides more complete page examples, including `theme`, gradient fills, images, icons and speaker notes.
