# Color system

## How to apply colors (most important)

Coloring steps:

1. **Find how many groups the chart has** (layers, branches, categories, stages...)
2. **Pick a different color for each group** (choose 2-4 colors from the palette)
3. **Group containers** get a light fill — tells the reader "this part is one unit"
4. **Nodes inside a group** get a white fill + the dark borderColor of that group — tells the reader "these belong to this group"

Concrete mapping (classic palette):

| Group | Layer container fillColor | Layer container borderColor | Inner node borderColor |
|------|----------------|-------------------|---------------------|
| Group 1 | #F0F4FC (light blue) | #5178C6 | #5178C6 |
| Group 2 | #EAE2FE (light purple) | #8569CB | #8569CB |
| Group 3 | #DFF5E5 (light green) | #509863 | #509863 |
| Group 4 | #FEF1CE (light yellow) | #D4B45B | #D4B45B |
| Group 5 | #FEE3E2 (light red) | #D25D5A | #D25D5A |
| Inner node | #FFFFFF | Follows its group | — |

**How to color each chart type**:
- Architecture diagram with 3 layers → one color per layer, light fill for the layer background, white + dark border for the nodes inside the layer
- Comparison table with 3 columns → one color per column header, and the data cells of that column get a border of the same color
- Organization structure with 4 departments → one color per department, sub-departments white + a border of the same color
- Flowchart → one color for start/end nodes, one color for decision nodes, white for step nodes

> [!IMPORTANT]
> **User color choices come first.** If the user specifies color values/a style, follow them. If the user gives only 1-2 color values, derive the full palette: primary color → light background → dark border → grayish connector color.
> When the user **has not specified** colors, you MUST pick colors from the palette table above and must not use invented color values that are not in the table (`#E8F3FF`, `#1664FF`, `#14C9C9`, etc. are all not in the palettes).

---

## Structure rules

### Grouping — different layers/groups MUST use different colors

Choose 2-4 colors, each representing one group. Nodes in the same group must be visually identical (same fillColor and borderColor).

### Depth — heavy outside, light inside

- Outer (large areas): light filled background
- Inner (individual nodes): white fill + group color border

### Clarity

- All nodes have a border (borderWidth=2)
- Spacing must not stick together (gap >= 8, >= 40 when there are connectors)
- Text must be clearly readable on the background (fontSize >= 14). The contrast between text and background color must be sufficient (see WCAG 2.1: at least 4.5:1 for body text, at least 3:1 for titles)
- Do not distinguish information by color alone — also use borders, shapes or text labels, so that users with color vision deficiency can understand it too
- Use gray (#BBBFC4) for connectors so they do not steal attention from the nodes

### Common parameters

| Parameter | Value | Why |
|------|---|--------|
| borderWidth | 2 | The border is clearly visible |
| borderRadius | 8 | Uniform rounded corners, tidy |
| gap (minimum) | 8 | Elements do not stick together |
| padding (minimum) | 8 | Content does not stick to the edge |
| gap (with connectors) | 40 | Leave room for arrows |
| fontSize (body) | >= 14 | Readable |
| fontSize (title) | >= 24 | Eye-catching |
| fontSize (auxiliary) | >= 13 | Easy on the eyes |

---

## Palette selection guide

Choose a suitable palette based on the keywords or scene of the user request. Use the "Classic" palette by default when none is specified.

| Palette | Applicable scenes | Keywords |
|------|---------|-------|
| Classic | General charts, explanatory documents | default, general |
| Business | Reports, enterprise architecture, formal documents | professional, formal, for executives |
| Tech | Technical architecture, DevOps, monitoring | technical, cool, dark tone |
| Fresh | Flowcharts, user journeys, tutorials | fresh, natural, light |
| Minimal | Paper illustrations, academic reports | academic, minimal, black and white |

---

## Preset palettes

Each palette defines colors for 7 roles. **The connector color is part of the palette**, and different palettes have different connector colors.

### Classic

| Role | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| Area background | #F0F4FC | #5178C6 | #1F2329 |
| Group title | #EAE2FE | #8569CB | #1F2329 |
| Content node | #FFFFFF | #5178C6 | #1F2329 |
| Second group | #DFF5E5 | #509863 | #1F2329 |
| Third group | #FEF1CE | #D4B45B | #1F2329 |
| Fourth group | #FEE3E2 | #D25D5A | #1F2329 |
| Emphasis/header | #1F2329 | #1F2329 | #FFFFFF |
| Connector | -- | -- | #BBBFC4 |

### Business

| Role | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| Area background | #EDF2F7 | #4A6FA5 | #1A202C |
| Group title | #D4E0ED | #4A6FA5 | #1A202C |
| Content node | #FFFFFF | #718BAE | #1A202C |
| Second group | #E8EDF3 | #5A7B9A | #1A202C |
| Third group | #F0F0F0 | #8895A7 | #1A202C |
| Emphasis/header | #2D4A7A | #2D4A7A | #FFFFFF |
| Connector | -- | -- | #718BAE |

### Tech

| Role | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| Canvas/area background | #0F172A | #1E293B | #E2E8F0 |
| Group title | #1E293B | #3B82F6 | #E2E8F0 |
| Content node | #1E293B | #334155 | #E2E8F0 |
| Second group | #1E293B | #8B5CF6 | #E2E8F0 |
| Third group | #1E293B | #10B981 | #E2E8F0 |
| Emphasis | #2563EB | #3B82F6 | #FFFFFF |
| Connector | -- | -- | #475569 |

### Fresh

| Role | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| Area background | #F0FDF4 | #86EFAC | #14532D |
| Group title | #DCFCE7 | #4ADE80 | #14532D |
| Content node | #FFFFFF | #86EFAC | #14532D |
| Second group | #ECFDF5 | #6EE7B7 | #14532D |
| Third group | #F0FDFA | #5EEAD4 | #134E4A |
| Emphasis | #16A34A | #16A34A | #FFFFFF |
| Connector | -- | -- | #86EFAC |

### Minimal

| Role | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| Area background | #F8F9FA | #DEE2E6 | #212529 |
| Group title | #E9ECEF | #ADB5BD | #212529 |
| Content node | #FFFFFF | #CED4DA | #212529 |
| Second group | #F1F3F5 | #868E96 | #212529 |
| Third group | #F8F9FA | #ADB5BD | #212529 |
| Emphasis/header | #495057 | #495057 | #FFFFFF |
| Connector | -- | -- | #ADB5BD |

---

## How to draw each element

> The examples below use the classic palette. If another palette is chosen, replace only the corresponding colors and keep the structure unchanged.

### Chart title

Tells the reader "what this chart is about". Large dark text, centered.

```json
{ "type": "text", "fontSize": 24, "textColor": "#1F2329", "textAlign": "center" }
```

### Area background

Encloses related content to tell the reader "these belong to the same broad category". Use a light color as fillColor and the corresponding dark color as borderColor. Put white nodes inside.

```json
{ "fillColor": "#F0F4FC", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8, "padding": 20 }
```

### Area label

Gives the area a name. Use a standalone text node, not the `title` property of a frame (it renders as a tiny title bar).

**Use the dark text color `#1F2329` for all area labels** and do not give each label a different color — color distinction is expressed through the background and border of the layer container, and label text color stays consistent.

```json
{ "type": "text", "width": 180, "height": "fit-content", "text": "Access layer", "fontSize": 20, "textColor": "#1F2329", "textAlign": "right" }
```

### Group title

Tells the reader "what this subgroup is called". Palette color fill + a dark border of the same color family.

```json
{ "fillColor": "#EAE2FE", "borderColor": "#8569CB", "borderWidth": 2, "borderRadius": 8, "fontSize": 14, "textColor": "#1F2329" }
```

### Content node

A concrete information item. White fill; the border color follows its group.

```json
{ "fillColor": "#FFFFFF", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8, "fontSize": 14, "textColor": "#1F2329" }
```

The borderColor of a white node depends on the group it belongs to:
```
In a blue group: fillColor="#FFFFFF"  borderColor="#5178C6"  borderWidth=2
In a purple group: fillColor="#FFFFFF"  borderColor="#8569CB"  borderWidth=2
Standalone node:     fillColor="#FFFFFF"  borderColor="#DEE0E3"  borderWidth=2
```
(Note: the above are classic palette values; for other palettes substitute the corresponding borderColor)

### Table header

Tells the reader "what dimension this column/row is". Dark fill + white text.

```json
{ "fillColor": "#1F2329", "borderColor": "#1F2329", "borderWidth": 2, "borderRadius": 0, "fontSize": 15, "textColor": "#FFFFFF", "textAlign": "center" }
```

### Icon component

A card combining icon + text. The `color` of the icon follows the borderColor of its group, matching the other nodes visually.

```json
{
  "type": "frame", "layout": "vertical", "gap": 4, "padding": 12,
  "alignItems": "center", "fillColor": "#FFFFFF", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8,
  "children": [
    { "type": "icon", "name": "server", "width": 36, "height": 36, "color": "#5178C6" },
    { "type": "text", "width": "fit-content", "height": "fit-content", "text": "Application server", "fontSize": 12 }
  ]
}
```

The icon color must be chosen to suit the context, e.g. use the borderColor of its group

### textColor rules

```
- Body: #1F2329 (dark, clear on white/light backgrounds)
- Auxiliary description: #646A73 (de-emphasized, does not steal attention)
- On dark backgrounds: #FFFFFF (inverted, clearly readable)
(The above are classic palette values; for other palettes see the corresponding textColor column)
```

### Auxiliary description

Supplementary information that does not steal attention from the main subject. Small gray text.

```json
{ "fontSize": 13, "textColor": "#646A73" }
```

### Connectors

Expresses relationships or flow between elements. Use the connector color of the palette.

```json
{ "lineColor": "#BBBFC4", "lineWidth": 2 }
```

### Layout container

A frame used purely for layout; the reader does not see it. Do not set fillColor or borderColor.

```json
{ "type": "frame", "layout": "vertical", "gap": 28, "padding": 32 }
```

### Group container

Encircles a set of nodes with a dashed box; lighter than an area background.

```json
{ "borderColor": "#DEE0E3", "borderWidth": 2, "borderDash": "dashed", "borderRadius": 8 }
```

---

## Common errors

Wrong: a different color for every node -> the reader cannot tell what forms one group
```json
{ "fillColor": "#8569CB" }, { "fillColor": "#5178C6" }, { "fillColor": "#509863" }
```
Correct: nodes in the same group are visually consistent -> the relationship is visible at a glance
```json
{ "fillColor": "#FFFFFF", "borderColor": "#8569CB" }, { "fillColor": "#FFFFFF", "borderColor": "#8569CB" }
```

Wrong: heavy colors both inside and outside -> the reader does not know where to look first
```json
{ "type": "frame", "fillColor": "#5178C6", "children": [{ "fillColor": "#8569CB" }] }
```
Correct: light outside and white inside -> see the structure first, then the details
```json
{ "type": "frame", "fillColor": "#F0F4FC", "children": [{ "fillColor": "#FFFFFF", "borderColor": "#5178C6" }] }
```

Wrong: connectors in the same colors as nodes -> they compete with the node colors for attention
```json
{ "connector": { "lineColor": "#5178C6" } }
```
Correct: connectors in the connector color of the palette -> they set off the nodes
```json
{ "connector": { "lineColor": "#BBBFC4" } }
```

Wrong: nodes without borders -> they blend into the background and the boundaries are invisible
```json
{ "fillColor": "#FFFFFF" }
```
Correct: nodes with borders -> clear boundaries
```json
{ "fillColor": "#FFFFFF", "borderColor": "#DEE0E3", "borderWidth": 2 }
```

Wrong: the whole chart in black, white and gray with no color distinction -> groups cannot be identified quickly
```json
{ "fillColor": "#FFFFFF", "borderColor": "#DEE0E3" }
```
Correct: a different color per group -> the structure is visible at a glance (blue group + purple group)
```json
{ "fillColor": "#F0F4FC", "borderColor": "#5178C6" }
{ "fillColor": "#EAE2FE", "borderColor": "#8569CB" }
```
