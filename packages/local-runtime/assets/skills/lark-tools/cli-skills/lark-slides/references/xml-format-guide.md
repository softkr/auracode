# XML format guide

This document is compiled from [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml) and explains the core structure and common usage of the Lark Slides XML Schema (SML 2.0).

## Basic structure

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <title>Presentation title</title>
  <slide>
    <style>
      <fill>
        <fillColor color="rgb(245, 245, 245)"/>
      </fill>
    </style>
    <data>
      <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
        <content textType="title">
          <p>Main title</p>
        </content>
      </shape>
    </data>
    <note>
      <content textType="body">
        <p>These are speaker notes.</p>
      </content>
    </note>
  </slide>
</presentation>
```

## Root element

### `<presentation>`

The protocol standard form must include the namespace `http://www.larkoffice.com/sml/2.0`. The current server implementation may also accept input without `xmlns`, but the protocol does not guarantee it.

**Attributes:**

| Attribute | Type | Required | Description |
|------|------|------|------|
| `width` | positiveInteger | Yes | Presentation width. Example: `960` |
| `height` | positiveInteger | Yes | Presentation height. Example: `540` |
| `id` | string | No | Presentation identifier |

**Child elements:**

| Element | Required | Description |
|------|------|------|
| `<title>` | No | Presentation title |
| `<theme>` | No | Global theme |
| `<slide>` | Yes | Slide page, at least 1, at most 100 |

## Theme

### `<theme>`

`<theme>` currently consists of two parts:

- `<background>`: presentation-level background fill
- `<textStyles>`: collection of theme text styles

Child elements allowed under `<textStyles>`:

- `<title>`
- `<headline>`
- `<sub-headline>`
- `<body>`
- `<caption>`

These elements define the default styles of the theme, not the page structure. Common attributes:

| Attribute | Description |
|------|------|
| `fontFamily` | Font |
| `fontSize` | Font size |
| `fontColor` | Font color |

## Slide element

### `<slide>`

The structure of a single slide is fairly strict.

**Attributes:**

| Attribute | Type | Required | Description |
|------|------|------|------|
| `id` | string | No | Slide identifier |

**The only direct child elements are:**

| Element | Required | Description |
|------|------|------|
| `<style>` | No | Page style |
| `<data>` | No | Page element container |
| `<note>` | No | Speaker notes |

This means `<title>`, `<headline>`, `<body>`, `<caption>` cannot be placed directly under `<slide>`.

## Text content model

### `<content>`

Actual page text is usually expressed with `<content>`, and its common locations are:

- Inside `shape`
- Inside `table/td`
- Inside `note`

**Common attributes:**

| Attribute | Description |
|------|------|
| `textType` | `title` / `headline` / `sub-headline` / `body` / `caption` |
| `verticalAlign` | Vertical alignment |
| `textAlign` | Horizontal alignment |
| `lineSpacing` | Line spacing |
| `fontSize` | Font size |
| `fontFamily` | Font |
| `color` | Font color |
| `bold` / `italic` / `underline` / `strikethrough` | Content-level styles |
| `wrap` | Whether to wrap lines automatically |

**Child elements it can contain:**

- `<p>`
- `<ul>`
- `<ol>`

### `<p>`

`<p>` is the paragraph element and can mix plain text with inline tags:

- `<br/>`
- `<strong>`
- `<em>`
- `<u>`
- `<span>`
- `<del>`
- `<a>`
- `<shadow>`
- `<outline>`

Examples:

```xml
<content textType="body" textAlign="left">
  <p>Plain text <strong>bold</strong> <em>italic</em> <a href="https://example.com">link</a></p>
  <ul>
    <li><p>List item 1</p></li>
    <li><p>List item 2</p></li>
  </ul>
</content>
```

## Common page elements

All page elements go inside `<data>`.

### `<shape>`

`shape` can represent not only ordinary shapes but also text boxes. Using `type="text"` is recommended for text boxes.

```xml
<shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
  <content textType="title">
    <p>Main title</p>
  </content>
</shape>
```

```xml
<shape type="rect" topLeftX="700" topLeftY="120" width="180" height="120">
  <fill>
    <fillColor color="rgba(100, 149, 237, 0.25)"/>
  </fill>
  <border color="rgb(100, 149, 237)" width="2"/>
</shape>
```

**Attributes:**

| Attribute | Required | Description |
|------|------|------|
| `type` | Yes | Shape type, `text` is a text box |
| `topLeftX` | Yes | Top-left X coordinate |
| `topLeftY` | Yes | Top-left Y coordinate |
| `width` | Yes | Width |
| `height` | Yes | Height |
| `rotation` | No | Rotation angle |
| `flipX` / `flipY` | No | Flip |
| `alpha` | No | Opacity |

**Optional child elements:**

- `<fill>`
- `<border>`
- `<reflection>`
- `<shadow>`
- `<content>`

### `<line>`

```xml
<line startX="100" startY="200" endX="420" endY="200">
  <border color="rgb(43, 47, 54)" width="2"/>
</line>
```

`line` uses `startX` / `startY` / `endX` / `endY`, not `x1` / `y1` / `x2` / `y2`.

### `<img>`

```xml
<img src="file_token_or_url" topLeftX="100" topLeftY="220" width="320" height="180"/>
```

`img` uses `topLeftX` / `topLeftY`, not `x` / `y`.

`src` accepts only two kinds of values:

| `src` form | Description |
|---|---|
| `file_token` (e.g. `boxcnXXXXXXXXXXXXXXXXXXXXXX`) | The token returned after uploading with `slides +media-upload` |
| `@<local path>` (e.g. `@./assets/chart.png`) | **Usable only in `slides +create --slides`**: the CLI uploads the file automatically and replaces it with a file_token |

> **Do not use http(s) external link URLs**: the Lark slides renderer does not proxy externally linked images, so `src="https://..."` usually shows as a broken image in the PPT. To use a web image, first download it into the CWD with `curl` or similar, then go through the upload procedure to get a `file_token`.

Two ways to insert a local image:

- **Creating a new PPT with images**: write `src="@./pic.png"` directly in `+create --slides`; the CLI creates a blank PPT, then before adding the slides it uploads automatically and replaces it with the token
- **Adding a new page with an image to an existing PPT**: first get a token with `slides +media-upload --file ./pic.png --presentation $PID`, then put that token into the XML of `xml_presentation.slide create`

### `<icon>`

```xml
<icon iconType="iconpark/Base/setting.svg" topLeftX="440" topLeftY="220" width="32" height="32"/>
```

### `<table>`

The table structure is as follows:

- `<table>`
- `<colgroup>` / `<tr>`
- Inside `<tr>`: `<td>`
- Inside `<td>`: `<content>` can be placed

### `<chart>`

A chart element must contain at least the following:

- `<chartPlotArea>`
- `<chartData>`

It can additionally contain the following:

- `<chartTitle>`
- `<chartSubTitle>`
- `<chartStyle>`
- `<chartLegend>`
- `<chartTooltip>`

When writing chart XML, it is recommended to follow the XSD and not invent a simpler chart DSL of your own.

## Style elements

### `<fill>`

```xml
<fill>
  <fillColor color="rgb(100, 149, 237)"/>
</fill>
```

### `<border>`

```xml
<border color="rgb(0, 0, 0)" width="2" dashArray="solid"/>
```

### Color formats

```xml
<fillColor color="rgb(255, 0, 0)"/>
<fillColor color="rgba(255, 0, 0, 0.5)"/>
<fillColor color="linear-gradient(90deg, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
<fillColor color="radial-gradient(circle at 50% 50%, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
```

## Speaker notes

### `<note>`

```xml
<note>
  <content textType="body">
    <p>This is the content of the speaker notes.</p>
  </content>
</note>
```

## Complete examples

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <title>Quarterly report</title>
  <theme>
    <textStyles>
      <title fontFamily="思源黑体" fontSize="54" fontColor="rgba(0, 0, 0, 1)"/>
      <body fontFamily="思源黑体" fontSize="18" fontColor="rgba(43, 47, 54, 1)"/>
    </textStyles>
  </theme>
  <slide>
    <style>
      <fill>
        <fillColor color="rgb(245, 245, 245)"/>
      </fill>
    </style>
    <data>
      <shape type="text" topLeftX="80" topLeftY="72" width="760" height="100">
        <content textType="title">
          <p>2024 Q1 report</p>
        </content>
      </shape>
      <shape type="text" topLeftX="80" topLeftY="200" width="520" height="180">
        <content textType="body">
          <p>Key metrics</p>
          <ul>
            <li><p>User growth: +25%</p></li>
            <li><p>Revenue growth: +30%</p></li>
            <li><p>Market share: 15%</p></li>
          </ul>
        </content>
      </shape>
      <shape type="rect" topLeftX="660" topLeftY="180" width="180" height="140">
        <fill>
          <fillColor color="rgba(100, 149, 237, 0.25)"/>
        </fill>
        <border color="rgb(100, 149, 237)" width="2"/>
      </shape>
    </data>
    <note>
      <content textType="body">
        <p>When explaining the growth rate, add the sample scope.</p>
      </content>
    </note>
  </slide>
</presentation>
```

## Best practices

1. Always include the namespace `xmlns="http://www.larkoffice.com/sml/2.0"`
2. Express page text with `shape type="text"` + `content`
3. Use the attribute names defined in the schema, such as `topLeftX` / `topLeftY`, `startX` / `startY`
4. Prefer the `rgb` / `rgba` color formats
5. Escape special characters according to XML rules
6. For a standard 16:9 page, `width="960"` and `height="540"` are recommended

## Reference documents

- [xml-schema-quick-ref.md](xml-schema-quick-ref.md)
- [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)
- [examples.md](examples.md)
- [slides_demo.xml](slides_demo.xml)
