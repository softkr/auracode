# PptxGenJS Reference

What a slide module needs from PptxGenJS. Behaviour notes were checked against version 4.0.1.
Examples assume a slide module's `pres` and `slide`:

```javascript
function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.bg };
  return slide;
}
module.exports = { createSlide };
```

## Units and canvas

Positions and sizes (`x`, `y`, `w`, `h`) are inches measured from the top-left corner. Font sizes,
line widths, margins and shadow distances are points. A position or size can also be a percentage
string such as `"50%"` of the slide.

| `pres.layout` | Width | Height |
| --- | --- | --- |
| `LAYOUT_16x9` (required by this skill) | 10 | 5.625 |
| `LAYOUT_16x10` | 10 | 6.25 |
| `LAYOUT_4x3` | 10 | 7.5 |
| `LAYOUT_WIDE` | 13.33 | 7.5 |

Set the layout before adding slides. Nothing warns you when an element runs past the edge, so check
`x + w` and `y + h` yourself.

## Four rules that prevent broken decks

**Write colors as six hex digits, with no `#` and no alpha digits.** Text and fills tolerate a `#`,
but a shadow copies it into the XML, which makes the file invalid. Eight digits turn a fill black and
also break a shadow. Transparency has its own option:

| Where | Option | Range |
| --- | --- | --- |
| Fill, line, text, image, background | `transparency` | 0 (solid) to 100 (invisible) |
| Shadow | `opacity` | 0 (invisible) to 1 (solid) |

**Build a new options object for every call.** The library converts units inside the object you pass.
A shadow used twice is converted twice, and its 6 pt blur becomes millions of points:

```javascript
const cardShadow = () => ({
  type: "outer", color: "1F2937", opacity: 0.18, blur: 8, offset: 3, angle: 90,
});
for (const x of [0.6, 3.6, 6.6]) {
  slide.addShape(pres.shapes.RECTANGLE, {
    x, y: 1.4, w: 2.8, h: 2.2, fill: { color: "FFFFFF" }, shadow: cardShadow(),
  });
}
```

**Keep a shadow's `offset` at zero or above.** A negative distance is not valid in the file format.
Turn the shadow with `angle` instead: 0 falls to the right, 90 down, 180 left and 270 up.

**End each line of a multi-part text with `breakLine: true`.** Parts without it continue on the same
line.

## Text

```javascript
slide.addText("Renewals grew for the third quarter", {
  x: 0.6, y: 0.4, w: 8.8, h: 0.7,
  fontFace: "Georgia", fontSize: 28, bold: true, color: "1F2937",
  align: "left", valign: "middle", margin: 0,
});

slide.addText(
  [
    { text: "Net retention ", options: { color: "6B7280" } },
    { text: "112%", options: { bold: true, color: "0F766E", breakLine: true } },
    { text: "Measured on contracts older than a year" },
  ],
  { x: 0.6, y: 1.3, w: 5, h: 0.9, fontFace: "Calibri", fontSize: 14, color: "374151", margin: 0 },
);
```

| Option | Notes |
| --- | --- |
| `margin` | Inner padding in points. PowerPoint adds about 0.1" at the sides when it is unset, so use `0` to line text up with a shape or image edge. An array is read as left, right, bottom, top, which differs from the published type comment; prefer one number. |
| `valign` | Middle when unset. Use `"top"` for body text that should start at the top of its box. |
| `charSpacing` | Letter spacing in points. `letterSpacing` is ignored without an error. |
| `paraSpaceAfter` | Space between paragraphs, in points. Prefer it to `lineSpacing` for lists, because `lineSpacing` also spreads the wrapped lines of one item. |
| `fit: "shrink"` | Only marks the box. PowerPoint resizes the text when someone edits it, so choose a size that already fits. |
| `rotate`, `hyperlink` | Degrees; `{ url }` or `{ slide: 3 }`. |

### Lists

Let PowerPoint draw the markers. A typed `•` or `-` stays in the text, does not indent wrapped lines
and appears next to a real bullet.

```javascript
slide.addText(
  [
    { text: "Migrate billing", options: { bullet: { type: "number" }, breakLine: true } },
    { text: "Move invoices first", options: { bullet: true, indentLevel: 1, breakLine: true } },
    { text: "Retire the old service", options: { bullet: { type: "number" } } },
  ],
  { x: 0.6, y: 2.4, w: 4.2, h: 1.8, fontSize: 15, color: "374151", valign: "top", paraSpaceAfter: 6 },
);
```

## Shapes

```javascript
slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
  x: 5.4, y: 1.4, w: 4, h: 1.2, rectRadius: 0.08,
  fill: { color: "0F766E", transparency: 85 }, line: { color: "0F766E", width: 0.75 },
});
slide.addShape(pres.shapes.LINE, {
  x: 5.4, y: 3, w: 4, h: 0, line: { color: "9CA3AF", width: 1, dashType: "dash", endArrowType: "triangle" },
});
slide.addShape(pres.shapes.OVAL, { x: 5.4, y: 3.3, w: 0.5, h: 0.5, fill: { color: "B45309" } });
```

- `rectRadius` rounds `ROUNDED_RECTANGLE` only; a plain `RECTANGLE` stays square.
- A straight color bar on the edge of a rounded card leaves gaps at the corners. Use a square card
  when the design needs an edge bar.
- Text can sit inside a shape: pass `shape: pres.shapes.OVAL` with a `fill` to `addText`.
- There is no gradient fill, and this skill does not allow gradients.

## Images

Use `path` for a local file, or `data` for bytes already in memory. Load remote pictures to disk first
so that a slow server cannot fail the build.

```javascript
// Fit a picture inside a frame without distorting it.
function fitInside(pixels, frame) {
  const scale = Math.min(frame.w / pixels.w, frame.h / pixels.h);
  const w = pixels.w * scale;
  const h = pixels.h * scale;
  return { x: frame.x + (frame.w - w) / 2, y: frame.y + (frame.h - h) / 2, w, h };
}

slide.addImage({
  path: "assets/dashboard.png",
  altText: "Dashboard with weekly active users",
  ...fitInside({ w: 1600, h: 900 }, { x: 5.4, y: 1.4, w: 4, h: 3 }),
});
```

- Compute the size as above rather than relying on `sizing: { type: "contain" }`. The library does not
  read the file's pixel size; it treats the `w` and `h` you give as the picture's proportions.
- `rounding: true` crops to an ellipse; use equal `w` and `h` for a circle.
- Also available: `rotate`, `flipH`, `flipV`, `transparency`, `shadow`, `hyperlink`.
- PNG, JPEG and GIF work everywhere. Convert SVG to PNG if the deck may be opened in older Office.

### Icons

`createSlide()` is synchronous, so prepare icons in a separate script before compiling. This one needs
`react`, `react-dom`, `react-icons` and `sharp`:

```javascript title=make-icons.js
const fs = require("node:fs");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const sharp = require("sharp");
const { FaShieldAlt, FaUsers } = require("react-icons/fa");

const icons = { shield: FaShieldAlt, users: FaUsers };

async function main() {
  fs.mkdirSync("assets", { recursive: true });
  for (const [name, Icon] of Object.entries(icons)) {
    const svg = renderToStaticMarkup(createElement(Icon, { size: 384, color: "#0F766E" }));
    await sharp(Buffer.from(svg)).png().toFile(`assets/icon-${name}.png`);
  }
}
main();
```

The `#` is right here because this color goes to SVG, not to PptxGenJS. Render icons several times
larger than they appear so that they stay sharp on a projector.

## Tables

```javascript
const head = (text) => ({ text, options: { bold: true, color: "FFFFFF", fill: { color: "1F2937" } } });
slide.addTable(
  [
    [head("Region"), head("Accounts"), head("Change")],
    ["North", "1,204", "+8%"],
    ["South", "981", "+3%"],
    [{ text: "Source: billing export", options: { colspan: 3, italic: true, color: "6B7280" } }],
  ],
  {
    x: 0.6, y: 1.4, w: 8.8, colW: [4, 2.4, 2.4], rowH: 0.4,
    fontSize: 13, color: "374151", valign: "middle", border: { type: "solid", pt: 0.5, color: "D1D5DB" },
  },
);
```

`colW` should add up to `w`. A merged cell takes `colspan` or `rowspan`; leave out the cells it covers.
Rows grow with their text, so confirm the bottom edge in a rendered preview.

## Charts

`pres.charts` has `BAR`, `BAR3D`, `LINE`, `AREA`, `PIE`, `DOUGHNUT`, `SCATTER`, `BUBBLE`, `BUBBLE3D` and
`RADAR`. They stay editable in PowerPoint, so prefer them to a picture of a chart.

```javascript
slide.addChart(
  pres.charts.BAR,
  [{ name: "Tickets", labels: ["Mar", "Apr", "May", "Jun"], values: [320, 285, 240, 198] }],
  {
    x: 0.6, y: 1.3, w: 5.4, h: 3.4, barDir: "col", barGapWidthPct: 60,
    chartColors: ["0F766E"], showLegend: false,
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: "374151", dataLabelFontSize: 11,
    catAxisLabelColor: "6B7280", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" },
  },
);

slide.addChart(
  pres.charts.LINE,
  [
    { name: "Plan", labels: ["Q1", "Q2", "Q3"], values: [10, 14, 18] },
    { name: "Actual", labels: ["Q1", "Q2", "Q3"], values: [9, 15, 21] },
  ],
  {
    x: 6.2, y: 1.3, w: 3.2, h: 3.4, chartColors: ["9CA3AF", "0F766E"], lineSize: 2.5, lineDataSymbol: "none",
    showLegend: true, legendPos: "b", valGridLine: { color: "E5E7EB", size: 0.5 }, catGridLine: { style: "none" },
  },
);
```

The defaults look unfinished. Before moving on:

- Set `chartColors` from the theme.
- Label values directly and drop the axis they repeat, or keep the axis and drop the labels.
- Hide the legend for one series; show it for two or more.
- Use `showPercent: true` on `PIE` and `DOUGHNUT`, and stop at about five slices.

## Backgrounds, masters and notes

```javascript
slide.background = { color: "F8FAFC" }; // or { path: "assets/cover.png" }
slide.addNotes("Mention the pricing change before the next slide.");
```

Define a master in `compile.js` only when several slides repeat the same fixed elements:

```javascript
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: "FFFFFF" },
  objects: [
    { rect: { x: 0, y: 0, w: 0.12, h: 5.625, fill: { color: "0F766E" } } },
    { placeholder: { options: { name: "heading", type: "title", x: 0.6, y: 0.4, w: 8.8, h: 0.7 }, text: "" } },
  ],
});
const fromMaster = pres.addSlide({ masterName: "CONTENT" });
fromMaster.addText("Roadmap", { placeholder: "heading" });
```

Create one `new pptxgen()` per output file. Reusing an instance carries the earlier slides along.
