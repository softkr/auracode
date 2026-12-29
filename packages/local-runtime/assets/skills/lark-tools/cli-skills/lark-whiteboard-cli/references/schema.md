# DSL Schema

> This file explains only **what can be written in the DSL**: node types, fields, enum values and hard constraints. Layout strategies, combination methods and the Dagre/Flex mental model are collected in `references/layout.md`.  
> `?` means the field is optional at the schema level. If stable output is needed, also consult the best practices in the corresponding scene or layout file.

**📝 Layout engine core rules**:
- **Basic behavior is the same as Flexbox**: Frame layout is based on the Yoga engine. `layout: 'horizontal'` = `flex-direction: row`, `fill-container` = `flex: 1`, `fit-content` = `width: auto`, and `gap` / `padding` / `alignItems` / `justifyContent` have the same semantics.
- **Enum values have no flex- prefix**: always use `'start'` / `'end'`, not the native CSS `'flex-start'` / `'flex-end'`.
- **Default alignment differs**: the default of `alignItems` is `'start'` (the native CSS default is `stretch`). So when cards in the same row need equal height, you **MUST explicitly declare** `alignItems: 'stretch'`.
- **Peculiarity of the Dagre engine**: `layout: 'dagre'`, as a dedicated topology connection engine, does not itself support `fill-container` width and height; to its parent container it is a self-adapting (shrink-wrapping) black box.

## WBDocument

```typescript
interface WBDocument {
  version: 2;
  nodes: WBNode[];   // Top-level nodes. A connector MUST be placed here and cannot be nested in children
}
```

## Node types

### Frame (container)

The only type that can contain child nodes. Used for grouping, layout and backgrounds.

```typescript
{
  type: 'frame';
  id?: string;
  x?: number; y?: number;       // Flex child nodes do not need x/y
  width: WBSizeValue;
  height: WBSizeValue;
  layout: 'horizontal' | 'vertical' | 'none' | 'dagre';  // Layout mode
  gap: number;                    // Must be written explicitly (nodes stick together otherwise and bugs are likely)
  padding: number | [number, number] | [number, number, number, number]; // Must be written explicitly (content sticks to the edge otherwise)
  justifyContent?: 'start' | 'center' | 'end' | 'space-between' | 'space-around';
  alignItems?: 'start' | 'center' | 'end' | 'stretch';
  layoutOptions?: {                 // Takes effect only when layout is 'dagre'
    rankdir?: 'TB' | 'BT' | 'LR' | 'RL';
    nodesep?: number;
    edgesep?: number;
    ranksep?: number;
    edges?: Array<[string, string] | [string, string, string]>; // [fromId, toId, label?] The engine lays out child nodes automatically and generates Bezier curve connectors
    isCluster?: boolean;            // Transparent subgraph. When true, child nodes take part in the parent Dagre topology computation and connectors can cross the boundary
    clusterTitle?: string;          // Floating subgraph title (snaps to the top-left automatically)
    clusterTitleColor?: string;     // Title color (HEX format, e.g. "#8B5CF6")
  };
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderDash?: 'solid' | 'dashed' | 'dotted';
  borderRadius?: number;
  children?: WBNode[];           // Cannot contain a connector
}
```

**Dagre nested layout rules**:

1. **Opaque node (Opaque Node)**: a sub-container inside Dagre, whether its `layout` is `flex`, `absolute` or `dagre`, is to the outer Dagre an opaque atomic node with a definite width and height unless it declares `isCluster: true`. Outer connectors cannot address its internal child nodes.
2. **Connector fallback redirection (Edge Redirect Fallback)**: when `edges` reference a child node ID inside an opaque node, the engine automatically redirects that endpoint to its nearest opaque ancestor. No error is raised and no dangling connector is produced.
3. **Transparent subgraph (Compound Cluster)**: when a sub-container declares both `layout: "dagre"` and `layoutOptions: { isCluster: true }`, it becomes a compound subgraph of the outer Dagre. Its internal child nodes take part directly in the outer topology computation, and connectors can cross the subgraph boundary. The subgraph performs no independent layout; its size is stretched automatically by the outer Dagre according to the bounding box of the internal nodes.

**Minimal isCluster usage**:
```json
{
  "type": "frame", "id": "cluster_a",
  "layout": "dagre", "layoutOptions": { "isCluster": true },
  "fillColor": "#F0FDF4", "borderColor": "#86EFAC", "borderWidth": 2, "borderDash": "dashed", "borderRadius": 16,
  "children": [
    { "type": "text", "text": "Area title", "fontSize": 11, "textColor": "#15803D" },
    { "type": "rect", "id": "node_inside", "width": 120, "height": 40, "text": "Internal node" }
  ]
}
```
> Note: `edges` MUST be written in the `layoutOptions` of the **outermost root Dagre**, not inside the cluster.
**Other constraints**:
- `layout / gap / padding` are optional at the schema level, but writing them explicitly in actual generation is recommended to avoid relying on default behavior.
- `layoutOptions` takes effect only when `layout: 'dagre'`.
- A `connector` cannot appear in `children`.

> **Virtual frame trap**: a frame without `fillColor`, `borderColor` or `borderWidth` may be treated as a pure layout container at compile time and skipped (its child nodes are promoted directly to the parent). If you give such a frame an `id` and connect an external connector to it, the frame disappears after compilation and the connector reference breaks. When this frame must be kept, add an appearance property that will not be optimized away.

### Basic shapes

```typescript
{
  type: 'rect' | 'ellipse' | 'cylinder' | 'diamond' | 'triangle' | 'trapezoid';
  id?: string;
  x?: number; y?: number;
  opacity?: number;              // 0-1, affects only the opacity of fillColor (no effect on frame/text/stickyNote)
  vFlip?: boolean;
  hFlip?: boolean;
  width: WBSizeValue;
  height: WBSizeValue;
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderDash?: 'solid' | 'dashed' | 'dotted';
  borderRadius?: number;
  topWidth?: number;             // Valid only for triangle / trapezoid: top edge width of a trapezoid or truncation width of a triangle apex
  text?: string | WBTextRun[];   // Plain text or rich text
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';     // Shape default 'center' (differs from CSS)
  verticalAlign?: 'top' | 'middle' | 'bottom';  // Shape default 'middle' (differs from CSS)
}
```

> **cylinder constraint**: the curvature of a cylinder is fixed at 16px and does not scale with width. If it is too wide it becomes a flat ellipse. `width: "fill-container"` is forbidden; you MUST use a fixed width + `height: "fit-content"`. Choose the width according to text length, usually 120-200px.

> **Shape inner padding (TEXT_INSET)**: Shape nodes have a forced inner padding, which fit-content compensates for automatically.
> - rect / ellipse / diamond / triangle: 12px on each of top, bottom, left and right
> - cylinder: top curve 32px + bottom curve 10px (+42px vertically), 7px on each of left and right
>
> When you need to compute a fixed size by hand: `actual text width/height + the corresponding inset`.
> Example: two lines of 14px font inside a rect are ~32px high → `height >= 32 + 24 = 56px`

### Text (pure text node)

```typescript
{
  type: 'text';
  id?: string;
  x?: number; y?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  text?: string | WBTextRun[];
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}
```

### StickyNote

```typescript
{
  type: 'stickyNote';
  id?: string;
  x?: number; y?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  fillColor?: '#FEF1CE' | '#F5D1A7' | '#DFF5E5' | '#CDF7CC' | '#C9E8EF' | '#D6DCF3' | '#D3CCEE' | '#F1C5E7' | '#F6C8C8'; // Sticky note background color (only these 9 are supported)
  text?: string | WBTextRun[];
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}
```

### Connector

MUST be placed in the top-level `nodes` array and cannot be nested inside the `children` of a frame.

```typescript
{
  type: 'connector';
  id?: string;
  connector: {
    from: string | { x: number; y: number };   // Node id or coordinates
    to:   string | { x: number; y: number };
    fromAnchor?: 'top' | 'right' | 'bottom' | 'left';
    toAnchor?:   'top' | 'right' | 'bottom' | 'left';
    lineShape?:  'straight' | 'polyline' | 'curve' | 'rightAngle'; // Straight line, rounded polyline, curve, right-angle polyline
    lineColor?: string;
    lineWidth?: number;
    lineStyle?: 'solid' | 'dashed' | 'dotted';
    startArrow?: 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond';
    endArrow?:   'none' | 'arrow' | 'triangle' | 'circle' | 'diamond';
    waypoints?: { x: number; y: number }[];  // Points the polyline passes through
    label?: string;                          // Label text in the middle of the connector
    labelPosition?: number;                  // Label position, 0-1, default 0.5 (midpoint)
  };
}
```

### SVG

```typescript
{
  type: 'svg';
  id?: string;
  x?: number; y?: number;
  opacity?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  svg: { code: string };         // SVG code string
}
```

#### Rendering specification

SVG is loaded onto the canvas through an `image/svg+xml` Blob and is **not in the HTML DOM**, so there are strict limitations:

**Required**:
- Include a `viewBox` attribute (e.g. `viewBox="0 0 24 24"`). The engine relies on it to determine the coordinate system
- Include `xmlns="http://www.w3.org/2000/svg"` (when SVG is parsed as standalone `image/svg+xml`, the XML specification requires a namespace declaration)

**Allowed elements** (pure geometric drawing):
- Basic shapes: `<rect>` `<circle>` `<ellipse>` `<line>` `<polyline>` `<polygon>` `<path>`
- Gradients/filters: `<defs>` `<linearGradient>` `<radialGradient>` `<filter>` `<feGaussianBlur>` `<feMerge>`
- Structure: `<g>` `<clipPath>` `<mask>` `<use>`

**Forbidden elements** (fonts and external resources cannot be loaded in the Blob sandbox):
- `<text>` `<tspan>` (replace with a DSL rect node at the same level + the text property)
- `<image>` (replace with a DSL image node at the same level)
- `<foreignObject>`
- Any attribute that references an external URL (such as `xlink:href` pointing to a remote resource)

#### Two typical usages

**1. Background decoration SVG** (large, same size as the frame)

Used to draw geometric backgrounds such as connectors, curves and glow effects. Text information is overlaid with rect nodes inside the same frame:

```json
{
  "type": "frame", "width": 1400, "height": 680, "layout": "none",
  "children": [
    { "type": "svg", "x": 0, "y": 0, "width": 1400, "height": 680,
      "svg": { "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1400 680\" ...>...</svg>" } },
    { "type": "rect", "x": 100, "y": 50, "width": 200, "height": 40,
      "text": "Label", "fillColor": "transparent" }
  ]
}
```

**2. Inline icon SVG** (24-48px, Feather/Lucide style)

For small icons in cards/buttons, pure stroke lines:

```json
{ "type": "svg", "width": 32, "height": 32,
  "svg": { "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#3B82F6\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><polyline points=\"12 6 12 12 16 14\"/></svg>" } }
```

### Icon (built-in icons)

References an icon from the built-in icon library of the whiteboard. Simpler than writing SVG by hand — only `name` needs to be specified.

```typescript
{
  type: 'icon';
  id?: string;
  x?: number; y?: number;
  width?: WBSizeValue;          // Default 48
  height?: WBSizeValue;         // Default 48, stays square
  name: string;                 // Icon name, picked from the output of npx -y @larksuite/whiteboard-cli@^0.2.0 --icons
  color?: string;               // Optional color override, hex format such as '#FF6600'
}
```

**Getting the available icons**: after planning the content and layout, run the following command to see all available icon names and pick from them:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --icons
```

Usage:
```json
{ "type": "icon", "id": "db", "name": "database", "width": 48, "height": 48 }
```

**Usage recommendations**:
- When the nodes in a chart represent concrete things (servers, users, databases, etc.), icons are more intuitive than text-only boxes
- 3-8 icons per chart is appropriate. Give key components icons and use ordinary shapes for secondary nodes
- Give icons a suitable color with `color`, e.g. one that matches the color scheme of the containing container
- Icons can be placed as frame children to take part in flex layout, and connectors can attach to icons by id
- Icon+text combination: put icon + text in a frame(vertical) to form a rich component

```json
{
  "type": "frame", "layout": "vertical", "gap": 8, "padding": 12,
  "alignItems": "center", "fillColor": "#F0F5FF", "borderColor": "#ADC6FF",
  "children": [
    { "type": "icon", "id": "db-icon", "name": "database", "width": 36, "height": 36 },
    { "type": "text", "text": "PostgreSQL", "fontSize": 12, "width": "fit-content", "height": "fit-content" }
  ]
}
```

---

## Rich text WBTextRun

The `text` field can be a plain string or a `WBTextRun[]` array. Similar to HTML inline styles: bold corresponds to `<b>`, italic to `<i>`, and listType to `<ol>/<ul>`. Each run is a piece of styled text:

```typescript
interface WBTextRun {
  content: string;               // Text content, may contain \n line breaks
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeThrough?: boolean;
  fontSize?: number;
  color?: string;                // Text color
  backgroundColor?: string;     // Text highlight background
  hyperlink?: string;
  listType?: 'none' | 'ordered' | 'unordered';
  indent?: number;               // Indent level
  quote?: boolean;               // Quote block
}
```

Examples:

```json
{
  "text": [
    { "content": "Title text\n", "bold": true, "fontSize": 16 },
    { "content": "Body content, ", "fontSize": 14 },
    { "content": "Highlighted part", "backgroundColor": "#FEF1CE", "fontSize": 14 }
  ]
}
```

Double quotes appearing in `text` and `content` MUST be written as `\"`. This is a requirement of the JSON specification. Use `\n` for line breaks (in JSON write `"first line\nsecond line"`; do not double-escape as `\\n`).

---

## Size values WBSizeValue

| Value                    | Meaning                        | Note                                   |
| --------------------- | --------------------------- | -------------------------------------- |
| `number`              | Fixed pixels                    | Any scene                               |
| `'fit-content'`       | Size determined by content              | The parent needs a Flex layout                     |
| `'fit-content(N)'`    | Same as above, fallback N when there is no content   | Same as above                                   |
| `'fill-container'`    | Fills the remaining space of the parent            | The parent needs a Flex layout, and the ancestor chain must have a fixed width |
| `'fill-container(N)'` | Same as above, fallback N when there is no Flex | —                                      |

`fill-container` has no effect under `layout: 'none'` (absolute positioning). `fit-content` can still be used on nodes with text (the engine measures text size through Yoga measureFunc).
