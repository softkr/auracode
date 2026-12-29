# Organization chart

Applies to: tree-shaped hierarchy scenes such as company organization structures, module dependency trees, and classification trees.

## Content constraints

- Levels ≤ 4
- ≤ 5 child nodes per parent node
- Leaf nodes must be meaningful (do not add empty nodes just to fill out numbers)
- Wrap long text manually with `\n` (e.g. "Head of Development\n(CTO)")

## Layout selection

| Pattern | When to use | Characteristics |
|------|---------|------|
| **tree (centered expansion)** | Hierarchies with clear reporting relationships | Root node centered, children arranged horizontally, expanded level by level. Wrap each "parent+children" in a vertical frame (subtree module) |
| **grid (matrix)** | Several departments at the same level, each with internal subdivisions | Divide departments evenly horizontally, a vertical list inside each department |

## Layout rules

Breaking the following rules tangles the connectors or collapses the layout:

1. **Subtree wrapping pattern (key)**: wrap each parent node and its group of children in one `layout: "vertical"` + `alignItems: "center"` frame. Putting all parent nodes on one layer and all child nodes on another is **forbidden**. *Result of violating: the centers of the parent node and the child group are offset, so the orthogonal connectors cannot merge and split into two parallel lines.*
2. **Same height recommended for same-level nodes**: unify the `height` of same-level nodes (e.g. 60-70) so the horizontal trunk of the connectors stays straight. If text lengths differ greatly you may use `fit-content`, but same-level nodes should have a similar number of text lines. *Result of violating: same-level nodes differ in height and the horizontal bends of rightAngle connectors become messy.*
3. **Vertical spacing >= 60**: vertical `gap: 60` between parent and child. *Result of violating: the connector engine lacks room to bend and merge, so lines cut through shapes or fork early.*
4. **Even widths for leaf containers**: compute the width of a horizontal frame holding leaf nodes by hand (sum of child widths + gap × (n-1)). e.g. two 120px nodes + 20px gap = `width: 260`. Or divide automatically with `fill-container`. *Result of violating: the parent node center and the child group center are off by pixels.*
5. **Horizontal gap between siblings at the same level: 20-40**
6. Minimum font size 14px
7. Connectors: every parent-child connector must use `lineShape: "rightAngle"` (bus style), `fromAnchor: "bottom"`, `toAnchor: "top"`. *Result of violating: the bus visual effect characteristic of organization charts is lost.*
8. Make the root frame wide enough (e.g. 1200-1600) that leaf nodes are not squeezed into overlapping
9. Differentiate levels progressively by fontSize, borderWidth, and color (e.g. Root dark gray → L1 light blue → L2 light green → L3 light purple)
10. Wrap long text manually with `\n` (e.g. "Infrastructure Division\n(incl. cloud native)") and make sure the node height can hold it

## Skeleton examples

### Tree expansion (subtree wrapping pattern)

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "width": 1200,
      "height": "fit-content",
      "layout": "vertical",
      "gap": 48,
      "padding": 40,
      "alignItems": "center",
      "children": [
        {
          "type": "text",
          "id": "title",
          "width": "fill-container",
          "height": "fit-content",
          "text": "[Chart title]",
          "fontSize": 24,
          "textAlign": "center",
          "verticalAlign": "middle"
        },
        {
          "type": "rect",
          "id": "root-node",
          "width": 240,
          "height": "fit-content",
          "borderWidth": 3,
          "borderRadius": 8,
          "text": "[Root node name]",
          "fontSize": 18,
          "padding": 12
        },
        {
          "type": "frame",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 40,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            {
              "type": "frame",
              "width": "fill-container",
              "height": "fit-content",
              "layout": "vertical",
              "gap": 48,
              "padding": 0,
              "alignItems": "center",
              "children": [
                {
                  "type": "rect",
                  "id": "child-a",
                  "width": 200,
                  "height": "fit-content",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[Child node name]",
                  "fontSize": 16,
                  "padding": 10
                },
                {
                  "type": "frame",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 40,
                  "padding": 0,
                  "alignItems": "stretch",
                  "children": [
                    { "type": "rect", "id": "leaf-a1", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[Leaf node name]", "fontSize": 14, "padding": 8 },
                    { "type": "rect", "id": "leaf-a2", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[Leaf node name]", "fontSize": 14, "padding": 8 }
                  ]
                }
              ]
            },
            {
              "type": "frame",
              "width": "fill-container",
              "height": "fit-content",
              "layout": "vertical",
              "gap": 48,
              "padding": 0,
              "alignItems": "center",
              "children": [
                {
                  "type": "rect",
                  "id": "child-b",
                  "width": 200,
                  "height": "fit-content",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[Child node name]",
                  "fontSize": 16,
                  "padding": 10
                },
                {
                  "type": "frame",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 40,
                  "padding": 0,
                  "alignItems": "stretch",
                  "children": [
                    { "type": "rect", "id": "leaf-b1", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[Leaf node name]", "fontSize": 14, "padding": 8 },
                    { "type": "rect", "id": "leaf-b2", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[Leaf node name]", "fontSize": 14, "padding": 8 }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    { "type": "connector", "connector": { "from": "root-node", "to": "child-a", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "root-node", "to": "child-b", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-a", "to": "leaf-a1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-a", "to": "leaf-a2", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-b", "to": "leaf-b1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-b", "to": "leaf-b2", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } }
  ]
};

fs.writeFileSync('diagram.json', JSON.stringify(doc, null, 2));
```

## Pitfalls

- **Separating parent and child layers (fatal error)**: do not put all same-level parent nodes in one horizontal frame and all child nodes somewhere else. You must wrap each parent node together with its children in an `alignItems: "center"` vertical frame.
- **Uneven heights among same-level nodes**: same-level nodes must have the same height (or a similar number of text lines). Otherwise the horizontal bends of rightAngle connectors become messy.
- **Insufficient vertical spacing**: the parent-child gap must be >= 60. If it is smaller, the connector engine cannot bend and merge. Do not use 80 either. With 3-4 levels it stretches excessively in the vertical direction.
- **Building a linear chain instead of a tree expansion**: the children of a parent must be spread horizontally, not made into a single chain.
- **Mixing straight into the connectors**: every parent-child connector must use `lineShape: "rightAngle"`, `fromAnchor: "bottom"`, `toAnchor: "top"`.
- **12px font on leaf nodes is unreadable**: minimum font size 14px.
- **All nodes the same size and style**: levels must differ in fontSize, borderWidth, and color (root>child>leaf).
