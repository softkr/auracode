# Layout system

## Layout decision

> Do not guess the layout from keywords. Analyze the information structure first, then decide the layout strategy.
> This file explains the general layout principles and skeleton templates. For field semantics see `references/schema.md`, and for complete scene patterns see each `scenes/*.md`.

General principle: **decide the main layout first, then the sub-layouts.**

**Quick judgment**:
- **Flex**: divide by layer and arrange by area
- **Dagre**: a dense relationship network, dominated by process chains
- **Absolute positioning**: spatial position carries information (geographic direction, topology coordinates, physical panels, etc.); compute coordinates with a script
- **Default choice**: when unsure, prefer **Flex**


**Dagre page-form unification principles**:
1. Dagre solves **topological relationships**; it does not automatically fill the canvas.
2. When Dagre is nested as a sub-container, it is by default an opaque node (Opaque Node): it first computes its own bounding box from its internal topology and then takes part in the parent layout as an atomic node. If connectors need to penetrate the boundary, you must declare `layout: "dagre"` + `layoutOptions: { isCluster: true }`.
3. In mixed layouts, Flex is better suited to partitioning and hierarchy, and Dagre to local complex relationships; but if Dagre is itself the main layout, it can perfectly well carry the main topology of the whole chart.
4. Before choosing Dagre, look at three things first: **the direction of the longest chain, whether the branches are symmetric, and whether there are long back edges/retry loops**. Whichever is out of balance is what will skew and inflate the bounding box.
5. Keep relationships such as long back edges, failure retries and cross-layer returns local first; if necessary split them into a local process area or a side note, so that a single edge does not blow up the whole Dagre width.
6. If the Dagre output shows obvious one-sided blank space in the parent container, an unbalanced width and height, or content occupying only a very small part, you MUST adjust `rankdir`, restructure the topology or add a symmetric information area in the parent layer; do not deliver it as is.

**Reading code to draw an architecture diagram**: scan the directory structure (divided by layer → Flex; divided by functional module → check the dependency direction) → grep the imports (one-way→Flex; mesh→ Dagre or Flex + Dagre) → unsure → default to Flex.

> **`x/y` inside a flex container are completely ignored!**

❌ Fatal error:
```json
{ "type": "frame", "layout": "vertical", "children": [
  { "type": "rect", "x": 100, "y": 0, "text": "Seoul" },
  { "type": "rect", "x": 540, "y": 0, "text": "Busan" }
]}
```
✅ Correct: use `layout: "none"` or put them in the top-level nodes and use x/y.

> **A `layout: "none"` (absolute positioning) container MUST have an explicit fixed width and height!**

❌ Fatal error:
```json
{ "type": "frame", "layout": "none", "width": "fit-content", "height": "fit-content", "children": [
  { "type": "rect", "x": 0, "y": 0, "text": "Area A" },
  { "type": "rect", "x": 500, "y": 0, "text": "Area B" }
]}
```
✅ Correct: an absolute-positioning container MUST be given an explicit fixed width and height:
```json
{ "type": "frame", "layout": "none", "width": 1064, "height": 680, "children": [
  { "type": "rect", "x": 0, "y": 0, "text": "Area A" },
  { "type": "rect", "x": 554, "y": 0, "text": "Area B" }
]}
```

**Construction method**:

| Layout type               | Approach                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| Pure Flex / Dagre        | Write the JSON directly                                                                   |
| Mixed layout (Flex wrapping Dagre) | Write the JSON directly (partition on the outside first and hand local complex relationships to Dagre; when nested, it is an opaque node by default) |
| Charts that depend heavily on geometric coordinates   | Generate the JSON with a script (node xxx.js)                                                |
| Special lines that need precise avoidance   | Script + `--layout` two stages                                                      |

---

## Grid methodology

Core concept: **draw the grid first, then fill in the content**.

First answer three questions:
1. **How many rows and columns does the information divide into?** One row or column per group
2. **How big is each cell?** Equal widths, or a primary and secondary?
3. **What is the spacing between rows and columns?** 24-32px between areas, 12-16px within the same area

---

## Choosing a layout pattern

| Pattern | Applicable scenes                     | DSL mapping                                                 |
| ---- | ---------------------------- | -------------------------------------------------------- |
| grid | Architecture diagrams, comparison tables, card walls, kanban | vertical frame with nested horizontal frames                     |
| flow | Complex flowcharts, microservice interactions       | `layout: "dagre"`, the engine computes the mesh connector layout automatically            |
| tree | Organization structures, module dependencies           | `layout: "dagre"` with `rankdir: "TB"`, or Flex with the root node centered |
| free | Geographic position layouts, recreating physical panels   | `layout: "none"` + x/y                                   |

Most charts use the grid or flow pattern. Use free only when the node coordinates themselves carry strong meaning (such as a map).

> All of the above are names of layout strategies; the `layout` property in the DSL supports only the four values `'horizontal'`, `'vertical'`, `'none'` and `'dagre'`.

---

## DSL to CSS Flexbox property mapping

| DSL property                         | Corresponding CSS mental model                                | Restrictions                                                                       |
| -------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| `layout: 'horizontal'`           | `flex-direction: row`                              | Without layout = absolute positioning                                                     |
| `layout: 'vertical'`             | `flex-direction: column`                           | Same as above                                                                       |
| `layout: 'none'`                 | `position: absolute` (child nodes use x/y)               | Child nodes cannot use `fill-container`; the container must have a fixed width and height                          |
| `layout: 'dagre'`                | Directed graph layout similar to Mermaid / DOT                    | Width and height support only `fit-content`; computes the bounding box from the topology first, then takes part in the parent layout; an opaque node by default when nested |
| `width/height: 'fill-container'` | `flex: 1` (main axis) / `align-self: stretch` (cross axis) | An ancestor must have a definite size                                                         |
| `width/height: 'fit-content'`    | `width/height: auto`                               | —                                                                          |
| `alignItems`                     | Same as CSS `align-items`                               | Only `'start'`/`'center'`/`'end'`/`'stretch'` (no flex- prefix)               |
| `justifyContent`                 | Same as CSS `justify-content`                           | Only `'start'`/`'center'`/`'end'`/`'space-between'`/`'space-around'`         |
| `gap`                            | Same as CSS `gap`                                       | Must be written explicitly (nodes stick together otherwise)                                               |
| `padding`                        | Same as CSS `padding`                                   | Must be written explicitly. Supports `number` / `[v,h]` / `[t,r,b,l]`                          |

The default of `alignItems` is `'start'` (the CSS Flexbox default is `stretch`). When cards of equal height are needed, you MUST write `alignItems: 'stretch'` explicitly.
The DSL syntax is a strict whitelist, so native CSS properties cannot be written (`alignSelf`, `flexWrap`, `margin`, etc. are not supported).

---

## DSL cautions

1. **A frame MUST have the layout property written**. Without it, all child nodes pile up in the top-left corner.

2. **fill-container deadlock trap**: when using `fill-container`, the ancestor chain must contain a fixed width (or height). Otherwise it deadlocks with `fit-content` and the size degrades to 0.
   Wrong example:
   ```json
   { "type": "frame", "layout": "horizontal", "width": "fit-content", "children": [
     { "type": "rect", "width": "fill-container" }
   ]}
   ```
   Correct example:
   ```json
   { "type": "frame", "layout": "horizontal", "width": 1200, "children": [
     { "type": "rect", "width": "fill-container" }
   ]}
   ```
3. **Do not wrap Dagre in an outer frame with fixed width and height**: the size of the Dagre output is determined by the topology and cannot be known in advance. The parent container should adapt with `fit-content`, or let Dagre be the top-level container; do not box it in with fixed pixels.
4. **A `layout: 'none'` container MUST have a fixed width and height** and must not be written as `fit-content`. Otherwise the absolute positioning of child nodes is easily scrambled.
5. **Use fit-content for the height of nodes with text**: the engine does not support overflow, so a hard-coded height truncates the text.
6. **Shape nodes have inner padding**: rect/ellipse/diamond/triangle 12px on each side; cylinder +42px vertically.
7. **flex-wrap is not supported**: when wrapping is needed, simulate it with nested frames.
8. **Layer order**: the later a node is in the array, the higher its layer. To overlay an annotation, put it at the end of the array.

---

## Layout selection guide

| Relationship you want to express             | How to arrange                   | DSL syntax                                                                     |
| -------------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| Sequence, top-to-bottom hierarchy     | Vertical stacking                 | `layout: 'vertical'`                                                         |
| Parallel, equally important, comparable     | Equal horizontal division                 | `layout: 'horizontal'` + `alignItems: 'stretch'` + `width: 'fill-container'` |
| An area has a name and the name is on the side     | Side label + content side by side        | Horizontal frame: [text(label), frame(content)]                                        |
| Several large areas, each independent       | Arrange the areas vertically             | A vertical frame wrapping several colored frames                                                  |
| Does not fit in one row and needs wrapping | Simulate wrapping with nested horizontal frames  | A vertical frame wrapping several horizontal frames                                                  |
| Complex mesh relationships, topology     | **Dagre directed graph automatic layout** | `layout: 'dagre'` + `layoutOptions.edges`                                    |
| Node positions themselves are meaningful (map) | Absolute positioning                 | `layout: 'none'` + x/y                                                       |

These can be nested and combined freely. For example: vertical stacking (title) + vertical area arrangement (several layers) + equal horizontal division inside each layer (nodes).

---

## Layout examples

### Vertical stacking (title + content)

```json
{
  "type": "frame", "layout": "vertical", "gap": 28, "padding": 32,
  "width": 1200, "height": "fit-content",
  "children": [
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "Chart title", "fontSize": 24, "textAlign": "center" },
    ...content...
  ]
}
```

### Equal horizontal division (parallel elements)

```json
{
  "type": "frame", "layout": "horizontal", "gap": 16, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "alignItems": "stretch",
  "children": [
    { "type": "rect", "width": "fill-container", "height": "fit-content",
      "textAlign": "center", "verticalAlign": "middle", "text": "A" },
    { "type": "rect", "width": "fill-container", "height": "fit-content",
      "textAlign": "center", "verticalAlign": "middle", "text": "B" }
  ]
}
```

`alignItems: 'stretch'` + `width: 'fill-container'` = equal width and height.

### Side label + content

```json
{
  "type": "frame", "layout": "horizontal", "gap": 24, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "alignItems": "center",
  "children": [
    { "type": "text", "width": 160, "height": "fit-content",
      "text": "Area name", "fontSize": 20, "textColor": "#1F2329", "textAlign": "right" },
    { "type": "frame", "width": "fill-container", "height": "fit-content",
      ...area content...
    }
  ]
}
```

Do not use the `title` property of a frame as a label — it renders as a tiny title bar and is unreadable.

### Vertical area arrangement

Divide the content into a few large areas and distinguish each with a different color (pick colors from the palette in the style file):

```json
{
  "type": "frame", "layout": "vertical", "gap": 28, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "children": [
    { "type": "frame", "borderRadius": 8,
      "layout": "horizontal", "gap": 16, "padding": 20, ...area 1... },
    { "type": "frame", "borderRadius": 8,
      "layout": "horizontal", "gap": 16, "padding": 20, ...area 2... }
  ]
}
```

### Simulating line wrapping

When something does not fit in one row, split it into several horizontal frames:

```json
{
  "type": "frame", "layout": "vertical", "gap": 8, "padding": 0,
  "children": [
    { "type": "frame", "layout": "horizontal", "gap": 8, "padding": 0,
      "children": [item1, item2, item3, item4] },
    { "type": "frame", "layout": "horizontal", "gap": 8, "padding": 0,
      "children": [item5, item6] }
  ]
}
```

## Mixed layout for complex topologies (Dagre + Flex)

**Topologies with many connectors and tangled relationships (topology / process flow diagram / complex architecture diagram)**: when handling them, do not compute each node coordinate by hand; consider a **Flex + Dagre mixed layout strategy** first. There are two main nesting directions:

* **Outer Dagre + inner Flex (compound nodes)**: **the most recommended way to draw complex architectures**. `layout: "dagre"` computes the whole topology automatically and routes it smoothly, and the nodes are no longer plain rectangles but compound `frame` cards freely assembled with Flex (containing icons, main and sub titles, status, etc.), so nodes carry richer information.
* **Outer Flex + inner Dagre (local flow)**: the outer layer divides large business areas with Flex or absolute positioning, and a `layout: "dagre"` container inside a particular area handles the local business flow.
  * **Estimate the width before nesting**: Dagre stretches the bounding box as far as it likes to both sides according to the topology. If it may overflow horizontally, first change `rankdir` to `TB`, shorten the copy and lower `nodesep/ranksep`, and if necessary split a very long chain into step areas.

```json
{
  "type": "frame", "id": "arch_root",
  "layout": "dagre", "padding": 40,
  "width": "fit-content", "height": "fit-content",
  "layoutOptions": {
    "rankdir": "LR", "nodesep": 60, "ranksep": 100,
    "edges": [
      ["client", "auth_svc", "request"],
      ["auth_svc", "order_svc"],
      ["order_svc", "order_db"]
    ]
  },
  "children": [
    {
      "type": "frame", "id": "client",
      "layout": "vertical", "gap": 6, "padding": [12, 16],
      "alignItems": "center",
      "fillColor": "#F8FAFC", "borderColor": "#CBD5E1", "borderWidth": 2, "borderRadius": 10,
      "children": [
        { "type": "text", "text": "Client App", "fontSize": 14, "textColor": "#0F172A" },
        { "type": "text", "text": "React 18", "fontSize": 10, "textColor": "#64748B" }
      ]
    },
    {
      "type": "frame", "id": "cluster_gateway",
      "layout": "dagre", "layoutOptions": { "isCluster": true, "clusterTitle": "Gateway Tier", "clusterTitleColor": "#15803D" },
      "fillColor": "#F0FDF4", "borderColor": "#86EFAC",
      "borderWidth": 2, "borderDash": "dashed", "borderRadius": 16,
      "children": [
        { "type": "rect", "id": "auth_svc", "width": 120, "height": 40, "text": "Auth Service", "fillColor": "#DCFCE7", "borderColor": "#86EFAC", "borderWidth": 1, "borderRadius": 6, "fontSize": 12 },
        { "type": "rect", "id": "order_svc", "width": 120, "height": 40, "text": "Order Service", "fillColor": "#DCFCE7", "borderColor": "#86EFAC", "borderWidth": 1, "borderRadius": 6, "fontSize": 12 }
      ]
    },
    {
      "type": "frame", "id": "order_db",
      "layout": "vertical", "gap": 4, "padding": [10, 14],
      "alignItems": "center",
      "fillColor": "#FFFFFF", "borderColor": "#FECACA", "borderWidth": 2, "borderRadius": 10,
      "children": [
        { "type": "cylinder", "width": 50, "height": 36, "fillColor": "#FCA5A5", "borderColor": "#DC2626", "borderWidth": 1 },
        { "type": "text", "text": "Order DB", "fontSize": 12, "textColor": "#7F1D1D" }
      ]
    }
  ]
}
```

**Example key points**:
- `client` and `order_db` are **Flex compound nodes** (opaque nodes) that combine multiple lines of information internally with a vertical layout; to the outer Dagre they are atoms of fixed width and height.
- `cluster_gateway` is a **transparent subgraph** (`layout: "dagre"` + `isCluster: true`); external connectors can cross its boundary and reach `auth_svc` and `order_svc` directly.
- All `edges` are written together in the `layoutOptions` of the outermost root Dagre.

**Dagre nested layout rules**:

1. **Opaque node (Opaque Node)**: a sub-container inside Dagre, whether its internal layout is flex, absolute or dagre, is to the outer Dagre an opaque atomic node with a definite width and height unless it declares isCluster: true. Outer connectors cannot address its internal child nodes.
2. **Connector fallback redirection (Edge Redirect Fallback)**: when edges reference a child node ID inside an opaque node, the engine automatically redirects that endpoint to its nearest opaque ancestor. No error is raised and no dangling connector is produced.
3. **Transparent subgraph (Compound Cluster)**: when a sub-container declares both `layout: "dagre"` and `layoutOptions: { isCluster: true }`, it becomes a compound subgraph of the outer Dagre. Its internal child nodes take part directly in the outer topology computation, and connectors can cross the subgraph boundary. The subgraph performs no independent layout; its size is stretched automatically by the outer Dagre according to the bounding box of the internal nodes.

---

## Absolute positioning

Use absolute positioning when node positions themselves are meaningful (topology, maps, timeline axes). Most charts should prefer Flex.

### Mixed layout

Arrange automatically with Flex inside modules, and place modules freely with absolute positioning. Note: the `layout: "none"` parent container that holds these modules must first be given a **fixed width and height** before the child modules are placed in it.

```json
{
  "type": "frame", "layout": "none", "width": 1200, "height": 800,
  "children": [
    {
      "type": "frame", "id": "module-a", "x": 100, "y": 100,
      "width": 300, "height": "fit-content",
      "layout": "vertical", "gap": 8, "padding": 16,
      "children": [
        { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "Content 1" },
        { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "Content 2" }
      ]
    }
  ]
}
```

### Two-stage drawing

First produce a skeleton chart and export the coordinates, then add connectors and annotations based on the coordinates:

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i skeleton.json -o step1.png -l coords.json
```

`coords.json` contains the exact coordinates (absX, absY, width, height) of every node that has an id.

---

## Common spacing and sizes

| Parameter             | Common range    | Notes         |
| ---------------- | ----------- | ------------ |
| Overall chart width         | 1000-1400px | —            |
| Spacing between areas     | 24-32px     | —            |
| Node spacing within the same area | 12-16px     | —            |
| Spacing of nodes with connectors | >= 40px     | Leave room for arrows |
| Area inner padding       | 16-24px     | —            |
| Side label width       | 120-180px   | —            |

---

## Equal-size cards

When the cards in a row need equal width and height, do not write fixed pixels:

```json
{
  "type": "frame", "layout": "horizontal", "gap": 16, "padding": 0,
  "alignItems": "stretch",
  "children": [
    { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "A" },
    { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "B" }
  ]
}
```

`alignItems: 'stretch'` + `width: 'fill-container'` = equal width and height.
