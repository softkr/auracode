# Comparison chart / matrix

Applies to: scenes that compare several options across several dimensions, such as option comparison, feature matrices and technology selection.

## Content constraints

- **Make every cell substantial**: do not write just one keyword; give a concrete explanation (e.g. "MVCC multi-version concurrency control, supports row-level locking" rather than just "Supported")
- Content length may differ between cells, but no cell exceeds 5 lines
- Use `textAlign: "left"` for long text (more than 15 characters) (do not center it)
- The first row is the title row (object names) and the first column is the dimension label column
- At least 4 dimensions; expand the comparison dimensions fully

## Layout selection

| Pattern | When to use | Characteristics |
|------|---------|------|
| **Strict grid (default)** | All comparison scenes | Header row + data rows, each row a horizontal frame, rects in a row divided equally |
| **Card comparison (alternative)** | When there are few dimensions (2-3) | One independent card per object, listing the dimensions vertically inside the card. Cards divided equally horizontally: outer `layout: "horizontal"`, each card `width: "fill-container"` |

## Layout rules

- Outermost frame: `layout: "vertical"`, fixed `width` (e.g. 1000), `height: "fit-content"`
- Each row: horizontal frame, `width: "fill-container"`, `alignItems: "stretch"`
- All cells in a row use `width: "fill-container"` to divide the column widths equally
- `gap >= 12` between rows (do not use 8, it is too tight)
- Column `gap: 8-12` within a row
- Title row: white text on a dark background (the specific color is controlled by style)
- Keep visual consistency with a same-color border per column
- Cells use `height: "fit-content"`; do not write a fixed height

## Skeleton examples

### Table with 3 columns and 4 rows

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "width": 1000,
      "height": "fit-content",
      "layout": "vertical",
      "gap": 12,
      "padding": 0,
      "children": [
        {
          "type": "text",
          "id": "title",
          "width": "fill-container",
          "height": "fit-content",
          "text": "[Comparison chart title]",
          "fontSize": 24,
          "textAlign": "center",
          "verticalAlign": "middle"
        },
        {
          "type": "frame",
          "id": "header-row",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "h-dim", "width": "fill-container", "height": "fit-content", "text": "[Dimension]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 0, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-1", "width": "fill-container", "height": "fit-content", "text": "[Object A]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-2", "width": "fill-container", "height": "fit-content", "text": "[Object B]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-3", "width": "fill-container", "height": "fit-content", "text": "[Object C]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-1",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d1-dim", "width": "fill-container", "height": "fit-content", "text": "[Dimension 1]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-2",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d2-dim", "width": "fill-container", "height": "fit-content", "text": "[Dimension 2]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-3",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d3-dim", "width": "fill-container", "height": "fit-content", "text": "[Dimension 3]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        }
      ]
    }
  ]
}
```

## Pitfalls

- **A row spacing of 8px is too tight**: the gap between rows must be at least 12. 8 makes rows visually stick together.
- **Centering long text**: change text longer than one line to `textAlign: "left"`. Centered multi-line text is hard to read.
- **Too many columns making each one too narrow**: ≤ 5 columns (including the dimension column) is recommended for the compared objects; beyond that, merge dimensions or split into several tables.
- **Unequal column widths**: all data columns MUST be divided equally with `width: "fill-container"`; do not give a particular column a fixed width.
- **Unequal row heights**: each row frame MUST have `alignItems: "stretch"`. Otherwise cells in the same row end up with different heights depending on their number of text lines.
- **Forgetting the dimension label column**: put the dimension names in the first column, and give the title row (dimension column) a different visual treatment from the data columns.
- **Using a fixed height on cells**: cells MUST use `height: "fit-content"`. A fixed height truncates the text.
