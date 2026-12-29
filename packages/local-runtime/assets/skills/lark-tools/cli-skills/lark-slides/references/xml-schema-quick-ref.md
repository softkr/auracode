# XML Schema quick reference

This document is a condensed version of [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml). If the two differ, follow the original XSD.

## The most important rules

1. The protocol standard form uses `<presentation xmlns="http://www.larkoffice.com/sml/2.0">`. The current server implementation may also accept input without `xmlns`, but the protocol does not guarantee it
2. The only direct child elements of `<presentation>` are `<title>`, `<theme>`, `<slide>`
3. The only direct child elements of `<slide>` are `<style>`, `<data>`, `<note>`
4. Page text is usually expressed with `<content>`; do not place `<title>`, `<body>` directly under `<slide>`

## Minimal working example

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <slide>
    <data>
      <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
        <content textType="title">
          <p>Title</p>
        </content>
      </shape>
    </data>
  </slide>
</presentation>
```

## presentation root element

| Attribute | Required | Description |
|------|------|------|
| `width` | Yes | Presentation width, positive integer |
| `height` | Yes | Presentation height, positive integer |
| `id` | No | Presentation identifier |

**Child elements:** `<title>?`, `<theme>?`, `<slide>+`

## slide element

| Attribute | Required | Description |
|------|------|------|
| `id` | No | Slide identifier |

**Child elements:**
- `<style>?` - page style; currently `<fill>` can be placed in it
- `<data>?` - page element container; `shape`, `line`, `polyline`, `img`, `table`, `icon`, `chart`, `undefined` can be placed in it
- `<note>?` - speaker notes; `<content>` can be placed inside

## theme and text types

The `title`, `headline`, `sub-headline`, `body`, `caption` of the XSD mainly appear in the following places:

- Inside `<theme><textStyles>...</textStyles></theme>`, as theme text styles
- Inside `<content textType="...">`, as the text type of the content

The schema defaults of `textStyles` are as follows:

| textType | Default font size |
|----------|----------|
| `title` | 54 |
| `headline` | 38 |
| `sub-headline` | 32 |
| `body` | 16 |
| `caption` | 12 |

## content model

`<content>` can appear in `shape`, `table/td`, `note`, and its common attributes are as follows:

| Attribute | Description |
|------|------|
| `textType` | `title` / `headline` / `sub-headline` / `body` / `caption` |
| `textAlign` | Text alignment |
| `lineSpacing` | Line spacing, schema default `multiple:1.5` |
| `fontSize` | Font size |
| `fontFamily` | Font |
| `color` | Font color |
| `bold` / `italic` / `underline` / `strikethrough` | Text styles |

The child elements of `<content>` can only be the following:

- `<p>`
- `<ul>`
- `<ol>`

### content example

```xml
<content textType="body" textAlign="left">
  <p>Body content <strong>bold</strong> <em>italic</em> <a href="https://example.com">link</a></p>
  <ul>
    <li><p>List item 1</p></li>
    <li><p>List item 2</p></li>
  </ul>
</content>
```

## Common elements of data

### shape

```xml
<shape type="rect" topLeftX="120" topLeftY="120" width="240" height="120">
  <fill>
    <fillColor color="rgb(100, 149, 237)"/>
  </fill>
  <border color="rgb(0, 0, 0)" width="2"/>
</shape>
```

| Attribute | Required | Description |
|------|------|------|
| `type` | Yes | Shape type, `text` is a text box |
| `topLeftX` | Yes | Top-left X coordinate |
| `topLeftY` | Yes | Top-left Y coordinate |
| `width` | Yes | Width |
| `height` | Yes | Height |
| `rotation` | No | Rotation angle |

### line

```xml
<line startX="120" startY="120" endX="420" endY="120">
  <border color="rgb(43, 47, 54)" width="2"/>
</line>
```

### img

```xml
<img src="file_token_or_url" topLeftX="80" topLeftY="120" width="320" height="180"/>
```

`src` supports only a `file_token` returned by `slides +media-upload` or an `@<local path>` placeholder (uploaded automatically and replaced only in `+create --slides`). **Do not use http(s) external link URLs**: the Lark slides renderer does not proxy externally linked images, so an externally linked src is usually not displayed in the PPT. For local images, see [lark-slides-create.md](lark-slides-create.md#local-images-path-placeholders) / [lark-slides-media-upload.md](lark-slides-media-upload.md).

> **Note**: `width`/`height` are the display size **after cropping**. If the ratio differs from the original image, it is cropped automatically (this cannot be turned off with an attribute); to avoid cropping, match `width:height` to the original image ratio.

### icon

```xml
<icon iconType="iconpark/Base/setting.svg" topLeftX="80" topLeftY="120" width="32" height="32"/>
```

## Colors and styles

### fill

```xml
<fill>
  <fillColor color="rgb(255, 0, 0)"/>
</fill>
```

### border

```xml
<border color="rgb(43, 47, 54)" width="2" dashArray="solid"/>
```

### Color formats

```xml
<fillColor color="rgb(255, 0, 0)"/>
<fillColor color="rgba(255, 0, 0, 0.5)"/>
<fillColor color="linear-gradient(90deg, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
<fillColor color="radial-gradient(circle at 50% 50%, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
```

> **Note**: gradients must use the `rgba()` format with percentage stops. Example: `linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)`. Using `rgb()` or omitting the stops makes the server fall back to white. This rule applies to both the page background and shape fill.

### Page background

```xml
<!-- Solid background -->
<slide>
  <style>
    <fill>
      <fillColor color="rgb(245, 245, 245)"/>
    </fill>
  </style>
</slide>

<!-- Gradient background (must use rgba + percentage stops) -->
<slide>
  <style>
    <fill>
      <fillColor color="linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)"/>
    </fill>
  </style>
</slide>
```

## Notes example

```xml
<note>
  <content textType="body">
    <p>These are speaker notes.</p>
  </content>
</note>
```

## Detailed reference

- [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)
- [xml-format-guide.md](xml-format-guide.md)
- [examples.md](examples.md)
- [slides_demo.xml](slides_demo.xml)

## Schema version information

- **Version**: 2.0.0
- **Namespace**: http://www.larkoffice.com/sml/2.0
- **Release date**: 2025-11-03
