# Treemap (Treemap)

## Content constraints

- 3-5 categories, 2-4 subitems per category
- Area ratios must be computed in advance: each rectangle area = parent rectangle area * (value of this item / sum of values at the same level)
- Every leaf node label must include the value (e.g. "{{LABEL}} ({{VALUE}})")

## Layout selection

- **Generate coordinates with a script** (recommended): a Treemap needs exact area ratio calculation, so split rectangles recursively with a .js script, have the script output a JSON file, then call `npx -y @larksuite/whiteboard-cli@^0.2.0` to render it
- Working out coordinates by mental arithmetic is not suitable

## Layout rules

- Use the alternating split method (Slice-and-Dice): odd levels split width horizontally, even levels split height vertically
- Inside a parent rectangle you must reserve 30-40px of top space for the title, and child rectangles are placed starting at y + 35
- Child nodes must lie completely within the parent rectangle
- For a horizontal split: child width = parent width * (child value / parent total), and child x accumulates in order
- For a vertical split: child height = (parent height - 35) * (child value / parent total), and child y accumulates in order (remember to subtract the 35px reserved for the parent label)

### Area ratio calculation rules

1. **Area is strictly proportional to value**: for nodes at every level, the rectangle area `width * height` must be proportional to the value
2. **Odd levels split horizontally** (e.g. the first-level categories):
   - Pass the `height` and `y` coordinate of the parent rectangle to all child nodes (after subtracting the reserved label space)
   - Split the `width` of the parent rectangle by the share of each child value in the parent node: `child width = parent width * (child value / parent total)`
   - The `x` coordinate of child nodes accumulates in order to the right
3. **Even levels split vertically** (e.g. the second-level subitems):
   - Pass the `width` and `x` coordinate of the parent rectangle to all child nodes
   - Split the `height` of the parent rectangle by the share of each child value in the parent node: `child height = parent height * (child value / parent total)`
   - The `y` coordinate of child nodes accumulates in order downward
4. **Recurse level by level**: keep alternating horizontal and vertical splits until every leaf node has been assigned exact coordinates, width, and height

### Reserved space for parent labels

Every non-leaf rectangle must reserve 30-40px at the top for the category label. Child rectangles are placed starting at `y + 35` of the parent rectangle, and the usable height is `parent height - 35`.

Example: for a parent rectangle `{ x: 40, y: 40, height: 700 }`:
- Place the parent label at `y: 46` (6px top margin)
- Place child rectangles starting at `y: 75` (40 + 35)
- The usable height for child rectangles is `700 - 35 = 665`

## Skeleton examples

2-level treemap: 3 categories (Hardware 40, Software 35, Services 25), each with 2 subitems.

Root rectangle 1100x700; the first level splits width horizontally and the second level splits height vertically.

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "rect",
      "id": "root",
      "x": 40, "y": 40,
      "width": 1100, "height": 700,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 48, "y": 46,
      "width": 1084, "height": 24,
      "text": "{{ROOT_TITLE}}",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-A",
      "x": 40, "y": 75,
      "width": 440, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 48, "y": 81,
      "width": 424, "height": 24,
      "text": "{{CAT_A}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-A-item-1",
      "x": 40, "y": 110,
      "width": 440, "height": 380,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 48, "y": 116,
      "width": 424, "height": 24,
      "text": "{{ITEM_A1}} (24)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-A-item-2",
      "x": 40, "y": 490,
      "width": 440, "height": 250,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 48, "y": 496,
      "width": 424, "height": 24,
      "text": "{{ITEM_A2}} (16)",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-B",
      "x": 480, "y": 75,
      "width": 385, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 488, "y": 81,
      "width": 369, "height": 24,
      "text": "{{CAT_B}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-B-item-1",
      "x": 480, "y": 110,
      "width": 385, "height": 380,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 488, "y": 116,
      "width": 369, "height": 24,
      "text": "{{ITEM_B1}} (20)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-B-item-2",
      "x": 480, "y": 490,
      "width": 385, "height": 285,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 488, "y": 496,
      "width": 369, "height": 24,
      "text": "{{ITEM_B2}} (15)",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-C",
      "x": 865, "y": 75,
      "width": 275, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 873, "y": 81,
      "width": 259, "height": 24,
      "text": "{{CAT_C}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-C-item-1",
      "x": 865, "y": 110,
      "width": 275, "height": 399,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 873, "y": 116,
      "width": 259, "height": 24,
      "text": "{{ITEM_C1}} (15)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-C-item-2",
      "x": 865, "y": 509,
      "width": 275, "height": 231,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 873, "y": 515,
      "width": 259, "height": 24,
      "text": "{{ITEM_C2}} (10)",
      "fontSize": 14
    }
  ]
}
```

Area ratio check (first level, horizontal width split):
- Hardware 40/100 * 1100 = 440, Software 35/100 * 1100 = 385, Services 25/100 * 1100 = 275
- Child rectangles start at y=75, usable height 665

## Pitfalls

- **Parent label hidden by child rectangles** (most serious): child rectangles must be placed starting at y + 35 (relative to the top of the parent rectangle) to leave space for the parent category label
- **Category label not visible**: the category label text node must be added before the child rectangle rect nodes (nodes later in z-index are on top)
- **Wrong area ratios**: always compute the ratios in advance with a script; do not do mental arithmetic
- **No color distinction**: each top-level category must use a different background color (chosen from the palette), and all child nodes inherit that color family
