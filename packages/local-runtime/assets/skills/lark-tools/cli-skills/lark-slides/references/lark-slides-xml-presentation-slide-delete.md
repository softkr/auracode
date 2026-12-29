# lark-slides xml_presentation.slide delete

## Purpose

Deletes a slide page from a given XML presentation.

## Commands

```bash
lark-cli slides xml_presentation.slide delete --as user --params '<json_params>'
```

## Parameter description

| Parameter | Type | Required | Description |
|------|------|------|------|
| `--params` | JSON string | Yes | Path parameters and query parameters |

### params JSON structure

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id",
  "revision_id": -1,
  "tid": "idMock"
}
```

| Field | Type | Required | Description |
|------|------|------|------|
| `xml_presentation_id` | string | Yes | Unique identifier of the presentation |
| `slide_id` | string | Yes | Unique identifier of the slide to delete |
| `revision_id` | integer | No | Presentation version number; `-1` means the latest version |
| `tid` | string | No | Transaction ID of the lock |

## Usage examples

### Delete a specific slide

```bash
lark-cli slides xml_presentation.slide delete --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id"
}'
```

### Delete combined with a query (using jq)

```bash
# First read the XML content and confirm the page to delete
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' | jq -r '.xml_presentation.content'

# Then delete by the known slide_id
lark-cli slides xml_presentation.slide delete --as user --params '{"xml_presentation_id":"slides_example_presentation_id","slide_id":"slide_example_id"}'
```

## Return value

On success, returns deletion confirmation information:

```json
{
  "revision_id": 100
}
```

### Return field description

| Field | Type | Description |
|------|------|------|
| `revision_id` | integer | Latest version number after deletion |

## Common errors

| Error code | Meaning | Solution |
|--------|------|----------|
| 404 | Presentation does not exist | Check that `xml_presentation_id` is correct |
| 404 | Slide does not exist | Check that `slide_id` is correct, or whether the slide was already deleted |
| 400 | The only slide cannot be deleted | A presentation must keep at least one slide page |
| 403 | Insufficient permission | Check that you have the `slides:presentation:update` or `slides:presentation:write_only` scope |

## Notes

1. **Required before executing**: check the latest parameter structure with `lark-cli schema slides.xml_presentation.slide.delete`
2. **Deletion is irreversible**: the delete operation cannot be undone, so make sure important content is backed up
3. **Keep at least one page**: a presentation must have at least one slide page; deleting the last page causes an error
4. **Version control**: if you rely on version numbers for concurrency control, confirm `revision_id` before deleting
5. **Getting slide_id**: save the return value when creating slides; the server short ID cannot be derived directly from the XML returned by `get` alone

## How to get slide_id

### Method 1: Save it at creation

```bash
lark-cli slides xml_presentation.slide create --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>New page</p></content></shape></data></slide>"
  }
}'
```

The `slide_id` in the returned result is the value needed for later deletion.

## Batch deletion recommendations

If you need to delete several slides, it is recommended to prepare the list of `slide_id` values to delete first, then delete them one by one:

```bash
for slide_id in sld_a sld_b sld_c; do
  lark-cli slides xml_presentation.slide delete --as user --params "{\"xml_presentation_id\":\"slides_example_presentation_id\",\"slide_id\":\"$slide_id\"}"
done
```

## Related commands

- [slides +create](lark-slides-create.md) - create an empty PPT
- [xml_presentations get](lark-slides-xml-presentations-get.md) - read PPT content
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) - add a slide page
