# Swimlane diagram (Swimlane)

Applies to: end-to-end flows across roles/systems (user/gateway/service/storage/callback), multi-lane collaboration flows, and system interaction flow diagrams.

Two orientations are supported:
- **Horizontal swimlanes**: lanes are horizontal bands (arranged top to bottom) and the flow advances left to right
- **Vertical swimlanes**: lanes are vertical columns (arranged left to right) and the flow advances top to bottom

## Content constraints

- 3-7 lanes recommended. Beyond 7, readability drops sharply. If more are unavoidable, first merge similar ones or split into two diagrams
- 4-8 stages recommended. Beyond 8, first merge adjacent stages or switch to “representative stages”
- At most 1 “main step card” per lane in each stage. If one stage needs several steps, stack them vertically in one cell (2-3 is the limit)
- Keep node text mainly to 1-2 lines. Wrap long text manually with `\n` so a single over-long line does not make the card too wide
- Draw only the necessary connectors: the structure of a swimlane diagram already expresses “which role/system it belongs to + order of occurrence”, so use connectors only for cross-lane interactions, key causal relationships, and asynchronous event flows

## Layout selection

| Pattern | When to use | Characteristics |
|------|---------|------|
| **Horizontal swimlanes** | Recommended default. The flow naturally advances left→right | lanes=rows, stages=columns; the same stage across lanes is strictly aligned on x |
| **Vertical swimlanes** | When the user explicitly asks for a vertical version or the canvas suits vertical scroll reading better | lanes=columns, stages=rows; the same stage across lanes is strictly aligned on y |

## Layout rules

### Common rules (apply to both orientations)

1. **Grid alignment is the top priority**: the same stage across lanes must be strictly aligned (x for horizontal, y for vertical). Implement alignment with a “shared stage ruler (stage ruler / stage slots)”; do not rely on eyeballing or arbitrary per-node coordinates
2. **Create only real nodes**: to keep stages strictly aligned across lanes, uniformly keep a transparent **stage cell** for every stage. Create card nodes only inside the cells of real stages, mapped to the matching slot by stage index
3. **No background color on lane containers**: each lane is a visible group container that expresses grouping with its border only (a uniform thin light-gray dashed line is recommended: `borderDash: "dashed"`, `borderWidth: 1`, `borderColor: "#DEE0E3"`). To reduce visual noise, **no colored background may be used as a lane fill**. You must state `fillColor: "transparent"` explicitly to keep it visually transparent
4. **Step cards**: use `rect`. For a clear visual hierarchy, cards **must be filled with a light background color** (see the light palette in `references/style.md`, e.g. a very light theme color), with the border in the primary color of that theme (`borderWidth: 1-2`) and dark text for readability (e.g. `#1F2329`). Keep rounded corners uniform, and size width and height for readability so cards are not so narrow that they wrap a lot
5. **Spacing**: if there are connectors, the main-axis spacing between cards must be `gap >= 40`. If a connector has text (`label`), the main-axis spacing must be `gap >= 64` to give enough reading room.

### Child node alignment

- **Strictly align the same stage**: all lanes reuse the same set of stage slots. Do not align by the own widths of the cards or by eye
- **Matching card widths**: step cards in the same lane must have a uniform width. Using one fixed width or strictly reusing the same slot width is recommended
- **Use stack containers uniformly**: stages with content uniformly use a `layout: "vertical"` stack frame (1-3 cards stacked vertically). Empty stages create no stack/card but keep the transparent cell to guarantee alignment
- **Center vertically while keeping alignment**: stage cells default to `alignItems: "stretch"`, and `justifyContent: "center"` centers the cards in the cell so the left and right boundaries align strictly
- **Do not distinguish rows/columns by fill color**: the stage grid needs no background color by default. If a “faint” row/column boundary hint is needed, prefer adding a 1px thin border to the stage cell (keep `fillColor: "transparent"` so it stays visually transparent)

### Flex grid mode (default)

- The lane body uses Flex layout: `layout: "horizontal"` for horizontal swimlanes, `layout: "vertical"` for vertical swimlanes
- Create a **stage cell** (placeholder cell) for each stage. Cells of empty stages stay transparent, and inside a cell a `layout: "vertical"` stack holds 1-3 cards
- Common parameters: `slotWidth: 180-220` (cell width for horizontal swimlanes), `slotHeight: 64-104` (recommended cell height range for vertical swimlanes), `gap: 40-56` (must be ≥40 if there are connectors), `stackGap: 8`, `lanePadding: 16`
- Alignment rule: all lanes reuse the same `slotWidth/slotHeight/gap`. The same stage uses the same cell index in every lane, which guarantees strict alignment
- Size semantics: the lane body `width/height` is `"fit-content"` (Yoga auto-fit), cards use `height: "fit-content"`, and child `x/y` is not written inside Flex containers
- Content density: 1-2 lines of card text, a stacking limit of 2-3 per stage. Beyond the limit, prefer splitting into adjacent stages or shortening the text

### Spacing between lanes (lanesGap)

- The root container holds all lanes: `layout: "vertical"` for horizontal swimlanes, `layout: "horizontal"` for vertical swimlanes
- Fix the main-axis spacing between lanes, `lanesGap` (`64-80` recommended). Wider spacing gives cross-lane connectors (especially with text) more whitespace and reduces the sense of overlap
- Each lane is a child frame of the root container and internally uses the Flex grid stage cell layout above
- `lanesGap` is independent of `lanePadding/stackGap`, and changes in lane content must not affect the spacing between lanes
- 4px baseline alignment: aligning `lanesGap`, `lanePadding`, and cell sizes to multiples of 4 is recommended

### Horizontal swimlanes (lanes=rows, stages=columns)

- Root container: `layout: "vertical"`, fixed `gap: lanesGap`, `alignItems: "stretch"`, title at the very top
- Each lane: one visible frame (group container), split internally into two parts with `layout: "horizontal"`:
  - Left lane label: fixed-width text (e.g. 100-140), vertically centered, left-aligned (`textAlign: "left"`). The title must stand out more than the step cards; prefer achieving this with `fontSize: 18-20` + `fontWeight: "bold"` + a `textColor` matching the lane border
  - Right lane body: `layout: "horizontal"`, containing the full array of stage **stage cell** entries. Cell width is fixed at `slotWidth`, `gap` is uniform between adjacent cells, and empty-stage cells stay transparent
- Step cards: a uniform card width (e.g. 160-220) is recommended, and all lanes reuse the same `slotWidth / gap` to strictly guarantee x alignment of stages across lanes

### Vertical swimlanes (lanes=columns, stages=rows)

- Root container: `layout: "horizontal"`, fixed `gap: lanesGap`, `alignItems: "stretch"`, title at the very top
- Each lane: one visible frame (group container), internally `layout: "vertical"`:
  - Top lane label: must go in a separate `lane label frame`; the label frame uses `width: "fill-container"`, `alignItems: "center"`, `justifyContent: "center"` and secures a gap from the top edge of the lane with `paddingTop` (`12-16` recommended, aligned to the 4px baseline, e.g. `padding: [12, 8, 8, 8]`). The inner text uses `width: "fill-container"` + `textAlign: "center"` so the title is **horizontally centered** at the top of the whole lane
  - lane body: `layout: "vertical"`, containing the full array of stage **stage cell** entries. Cell height is fixed at `slotHeight`, `gap` is uniform between adjacent cells, and empty-stage cells stay transparent
  - Center the content: `alignItems: "center"` + `justifyContent: "center"` is recommended on stage cells so cards are centered horizontally/vertically within each cell. Keep card width no larger than `slotWidth` (or fixed), to avoid `"fill-container"` stretching it so it “looks off-center”
- Step cards: a uniform card height or uniform `slotHeight / gap` is recommended to strictly guarantee y alignment of stages across lanes
- The outer lane container must explicitly set `fillColor: "transparent"`, `borderDash: "dashed"`, `borderWidth: 1`, `borderColor: "#DEE0E3"` (uniform light gray). Otherwise it is compiled as a virtual frame and is not rendered
- Uniform height (Flex auto-fit, optional): use `alignItems: "stretch"` on the root container and `height: "fill-container"` on the outer frame of each lane. Inside the lane, keep the lane label + lane body structure

Examples:

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "lanes-root",
      "x": 40, "y": 40,
      "layout": "horizontal",
      "gap": 64,
      "alignItems": "stretch",
      "children": [
        {
          "type": "frame",
          "id": "lane-left",
          "layout": "vertical",
          "width": "fit-content",
          "height": "fill-container",
          "fillColor": "transparent",
          "borderDash": "dashed",
          "borderWidth": 1,
          "borderColor": "#DEE0E3",
          "children": [
            { "type": "frame", "id": "lane-left-label-wrap", "layout": "vertical", "width": "fill-container", "height": "fit-content",
              "alignItems": "center", "justifyContent": "center", "padding": [12, 8, 8, 8], "children": [
                { "type": "text", "id": "lane-left-label", "text": "Lane Left", "width": "fill-container", "height": "fit-content",
                  "textAlign": "center", "verticalAlign": "middle", "fontSize": 18, "fontWeight": "bold", "textColor": "#5178C6" }
              ] },
            { "type": "frame", "id": "lane-left-body", "layout": "vertical",
              "gap": 64, "padding": 16,
              "children": [
                { "type": "frame", "id": "stage-1-cell-left", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center",
                  "children": [{ "type": "rect", "id": "c-s1", "width": 200, "height": "fit-content", "fillColor": "#E1EAFA", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8 }] },
                { "type": "frame", "id": "stage-2-cell-left", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center", "children": [] }
              ] }
          ]
        },
        {
          "type": "frame",
          "id": "lane-right",
          "layout": "vertical",
          "width": "fit-content",
          "height": "fill-container",
          "fillColor": "transparent",
          "borderDash": "dashed",
          "borderWidth": 1,
          "borderColor": "#DEE0E3",
          "children": [
            { "type": "frame", "id": "lane-right-label-wrap", "layout": "vertical", "width": "fill-container", "height": "fit-content",
              "alignItems": "center", "justifyContent": "center", "padding": [12, 8, 8, 8], "children": [
                { "type": "text", "id": "lane-right-label", "text": "Lane Right", "width": "fill-container", "height": "fit-content",
                  "textAlign": "center", "verticalAlign": "middle", "fontSize": 18, "fontWeight": "bold", "textColor": "#8569CB" }
              ] },
            { "type": "frame", "id": "lane-right-body", "layout": "vertical",
              "gap": 64, "padding": 16,
              "children": [
                { "type": "frame", "id": "stage-1-cell-right", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center", "children": [] },
                { "type": "frame", "id": "stage-2-cell-right", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center",
                  "children": [{ "type": "rect", "id": "d-s2", "width": 200, "height": "fit-content", "fillColor": "#EAE6F3", "borderColor": "#8569CB", "borderWidth": 2, "borderRadius": 8 }] }
              ] }
          ]
        }
      ]
    },
    { "type": "connector", "connector": { "from": "c-s1", "to": "d-s2",
      "lineShape": "polyline", "lineColor": "#BBBFC4", "lineWidth": 2, "endArrow": "arrow" } }
  ]
}
```

### Lane colors (default palette)

- **Lane borders**: all outer lane containers uniformly use a thin light-gray dashed line (`borderColor: "#DEE0E3"`, `borderWidth: 1`, `borderDash: "dashed"`).
- **Lane titles**: assign each lane a different theme color from the classic palette in `references/style.md`, and use that theme color for `textColor` of the lane title.
- **Content nodes (rect)**: use a "light fill + theme-color border" strategy. `fillColor` is a very light color matching the theme color of that lane (e.g. light blue, light purple), `borderColor` is the theme color, and `textColor` is uniformly the dark `#1F2329`.
- **Connectors (connector)**: the connector color is fixed at gray `#BBBFC4` and does not change with the lane color. When a connector has text (`label`), you must set a pure white background on the connector text (`labelFillColor: "#FFFFFF"`) to mask the underlying pattern, so the text does not become hard to read by overlapping a border.

Note: do not create "virtual frames" (see the explanation in `references/schema.md`). The outer lane level must have visible properties so it is not skipped at compile time.


## Connector rules (mandatory reference to connectors.md)

The choice and syntax of every connector in a swimlane diagram must strictly follow `references/connectors.md`; in particular:
- `connector` must be placed at the top level of `WBDocument.nodes` and cannot be nested in `children`
- Prefer automatic routing by default: `lineShape: "polyline"` / `"rightAngle"`, and do not write `waypoints`
- If `lineShape` is not specified, use `"rightAngle"` by default
- Force anchor directions only when truly necessary, and anchor choice must match the relative positions of the nodes
- If there are connectors, card spacing must be `gap >= 40`. If a connector has text (`label`), the main-axis spacing must be `gap >= 64`
- Connectors with text must set `labelFillColor: "#FFFFFF"` to mask the underlying pattern

Practical constraints in the swimlane diagram context:
- **Do not set anchors by default**; leave them to automatic inference by the engine. Set them only when you must force "left→right progression / top→bottom progression"
- When you need to express "async/event stream/push" (SSE/Chunk etc.): use `lineStyle: "dashed"` and explain the meaning with `label`. Other parameters follow connectors.md
- Do not connect to a "layout-only virtual frame that may be optimized away"; connect to concrete step card node ids wherever possible (see the virtual frame pitfall in `references/schema.md`)

## Skeleton examples

> The examples show the layout structure and alignment method. For actual node styles, refer to `references/style.md`, provided the current layout rules are met

- Horizontal swimlane example:

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "lanes-root",
      "x": 40,
      "y": 40,
      "layout": "vertical",
      "gap": 64,
      "alignItems": "stretch",
      "padding": 0,
      "width": "fit-content",
      "height": "fit-content",
      "children": [
        {
          "type": "frame",
          "id": "lane-a",
          "layout": "horizontal",
          "gap": 64,
          "padding": 16,
          "width": "fit-content",
          "height": "fill-container",
      "fillColor": "transparent",
      "borderDash": "dashed",
      "borderWidth": 1,
      "borderColor": "#DEE0E3",
          "children": [
        {
          "type": "text",
          "id": "lane-a-label",
          "text": "Lane A",
          "width": 120,
          "height": "fit-content",
          "textAlign": "left",
          "verticalAlign": "middle",
          "fontSize": 18,
          "fontWeight": "bold",
          "textColor": "#5178C6"
        },
        {
          "type": "frame",
          "id": "stage-1-cell-a",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": [
                {
                  "type": "rect",
                  "id": "a-s1",
                  "width": "fill-container",
                  "height": "fit-content",
                  "fillColor": "#E1EAFA",
                  "borderColor": "#5178C6",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[Stage 1 node]",
                  "fontSize": 14,
                  "textColor": "#1F2329",
                  "textAlign": "center",
                  "verticalAlign": "middle"
                }
              ]
            },
        {
          "type": "frame",
          "id": "stage-2-cell-a",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": []
        }
          ]
        },
        {
          "type": "frame",
          "id": "lane-b",
          "layout": "horizontal",
          "gap": 64,
          "padding": 16,
          "width": "fit-content",
          "height": "fill-container",
      "fillColor": "transparent",
      "borderDash": "dashed",
      "borderWidth": 1,
      "borderColor": "#DEE0E3",
          "children": [
        {
          "type": "text",
          "id": "lane-b-label",
          "text": "Lane B",
          "width": 120,
          "height": "fit-content",
          "textAlign": "left",
          "verticalAlign": "middle",
          "fontSize": 18,
          "fontWeight": "bold",
          "textColor": "#8569CB"
        },
        {
          "type": "frame",
          "id": "stage-1-cell-b",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": []
        },
        {
          "type": "frame",
          "id": "stage-2-cell-b",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": [
                {
                  "type": "rect",
                  "id": "b-s2",
                  "width": "fill-container",
                  "height": "fit-content",
                  "fillColor": "#EAE6F3",
                  "borderColor": "#8569CB",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[Stage 2 node]",
                  "fontSize": 14,
                  "textColor": "#1F2329",
                  "textAlign": "center",
                  "verticalAlign": "middle"
                }
              ]
            }
          ]
        }
      ]
    },
    {
      "type": "connector",
      "connector": {
        "from": "a-s1",
        "to": "b-s2",
        "lineShape": "polyline",
        "lineColor": "#BBBFC4",
        "lineWidth": 2,
        "endArrow": "arrow",
        "label": "[Cross-lane interaction]",
        "labelFillColor": "#FFFFFF"
      }
    }
  ]
}
```

- Vertical swimlane example: see "Vertical swimlanes" above

- Unify `slotWidth/slotHeight/gap` across all lanes and create a placeholder **stage cell** for each stage (empty-stage cells stay transparent)
- Do not write child `x/y` inside Flex containers. Achieve alignment through cell indexes and uniform sizes
- Create cards only in the cells of real stages. Empty stages create no card but keep the cell so the grid stays complete
- Place connectors at the top level of `nodes` and connect them to concrete step card ids, not to layout containers such as `lane-*-body`
- **Horizontal swimlanes**: the root container uses `layout: "vertical"` with fixed `lanesGap`; the lane body uses `layout: "horizontal"`; cells have a fixed width `slotWidth`; uniform main-axis `gap`
- **Vertical swimlanes**: the root container uses `layout: "horizontal"` with fixed `lanesGap`; the lane body uses `layout: "vertical"`; cells have a fixed height `slotHeight`; uniform main-axis `gap`
- **Lane title**: make the title stand out more than the step cards, but emphasize it only with font size, weight, and text color. Do not add a background bar to the lane title

## Pitfalls

- **Stage slots reused differently per lane**: the same stage gets misaligned. `slotWidth / slotHeight / gap` must be uniform across all lanes
- **Putting a connector in children**: causes a schema error or fails to connect (see connectors.md)
- **Drawing helper containers as visible elements**: supporting frames such as the lane body must keep `fillColor: "transparent"`, and no border is added except on lane group containers
- **Hand-writing waypoints too early**: let the engine route automatically first, and take manual control with waypoints only when necessary
- **Too many connectors**: reduce them according to the connector-count strategy in connectors.md. Otherwise cross-lane lines hide each other and become unreadable
