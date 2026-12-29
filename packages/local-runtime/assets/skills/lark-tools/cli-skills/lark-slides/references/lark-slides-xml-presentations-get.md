# lark-slides xml_presentations get

## Purpose

Read the complete XML content of a Lark Slides (PPT) presentation.

## Commands

```bash
lark-cli slides xml_presentations get --as user --params '<json_params>'
```

## Parameter description

| Parameter | Type | Required | Description |
|------|------|------|------|
| `--params` | JSON string | Yes | Path and query parameters. The structure follows the schema |

### params JSON structure

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "revision_id": -1
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `xml_presentation_id` | string | Yes | Unique identifier of the presentation |
| `revision_id` | integer | No | Revision number; `-1` is the latest revision |

## Usage examples

### Basic example

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}'
```

### Format the output with jq

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' | jq -r '.xml_presentation.content'
```

### Save to a file

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' > presentation_data.json
```

## Return value

On success, it returns the complete presentation information:

```json
{
  "xml_presentation": {
    "presentation_id": "slides_example_presentation_id",
    "revision_id": 1,
    "content": "<presentation xmlns=\"http://www.larkoffice.com/sml/2.0\" height=\"540\" width=\"960\"></presentation>"
  }
}
```

### Return field description

| Field | Type | Description |
|------|------|------|
| `xml_presentation.presentation_id` | string | Unique presentation identifier |
| `xml_presentation.revision_id` | integer | Revision number |
| `xml_presentation.content` | string | Complete content in XML format |

## Common errors

| Error code | Meaning | Solution |
|--------|------|----------|
| 404 | Presentation does not exist | Check that `xml_presentation_id` is correct |
| 403 | Insufficient permission | Check that you have the `slides:presentation:read` scope and that you have access permission |
| 400 | Invalid parameter format | Make sure `--params` is a valid JSON string |

## Notes

1. **Required before execution**: check the latest parameter structure with `lark-cli schema slides.xml_presentations.get`
2. The returned XML is in the `xml_presentation.content` field
3. If you only need part of the information, filter the response with a tool such as `jq`
4. Saving the retrieved XML to a file is recommended for later editing or backup

## Related commands

- [slides +create](lark-slides-create.md) - create an empty PPT
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) - add a slide page
- [xml_presentation.slide delete](lark-slides-xml-presentation-slide-delete.md) - delete a slide page
