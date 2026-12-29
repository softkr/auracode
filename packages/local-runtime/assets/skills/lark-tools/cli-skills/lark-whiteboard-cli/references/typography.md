# Typography rules

## Font size hierarchy table

| Level | Font size | Use | Alignment |
|------|------|------|------|
| H1 | 24-28 | Chart title (one per chart) | center |
| H2 | 18-20 | Area/layer label | right (side label) or center (top label) |
| H3 | 15-16 | Group title, card title | center or left |
| Body | 14 | Body text, node text | center (short label) or left (long text) |
| Caption | 13 | Auxiliary description, annotation | left |

Rules:
- No more than 3 font size levels in one chart
- Nodes at the same level must have exactly the same fontSize
- Font size difference between adjacent levels >= 4px

---

## Alignment rules

Shape nodes default to `textAlign: 'center'` + `verticalAlign: 'middle'` (the opposite of CSS). If left alignment is needed, it must be declared explicitly.

| Content type | Alignment |
|---------|---------|
| Short text (<=15 characters) | center |
| Long text (>15 characters) | left |
| Side label (layer name, area name) | right |
| Chart title | center |
| Multi-line description/paragraph | left |

---

## Chart title

Use a standalone text node, not the `title` property of a frame.

- Flex layout: place it as the first child of the outermost frame with `width: "fill-container"`
- Absolute positioning: set width to the overall chart width, `textAlign: "center"`

---

## Split the title and description into two nodes

When one card shows a name and a description together, wrap two text nodes in a frame; do not cram them into one shape:

```json
{
  "type": "frame", "layout": "vertical", "gap": 4, "padding": 12,
  "width": "fill-container", "height": "fit-content",
  "borderWidth": 2, "borderRadius": 8,
  "children": [
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "User service", "fontSize": 16 },
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "Handles sign-up, sign-in and personal information management", "fontSize": 13 }
  ]
}
```

---

## Icon+text combination

When arranging icon + text vertically: icon width and height 36-48px, text below at fontSize 12-13, outer frame gap 4-8. The visual proportion is best when the icon is 2-3 times larger than the text.

---

## Size rules

The `height` of a node with text MUST be `'fit-content'`. A hard-coded height truncates the text.

All nodes MUST declare `width` and `height` explicitly.
