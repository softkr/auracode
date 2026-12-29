# Pyramid diagram (Pyramid)

## Content constraints

- 3-6 levels, width decreasing from bottom to top
- One short label per level (a keyword or short phrase)
- Move long text beside the pyramid and keep only the core short text inside the shapes

## Layout selection

vertical frame + decreasing width per level. Keep it tight with a 4px gap.

## Layout rules

- The outer frame uses `layout: "vertical"` + `alignItems: "center"`
- The widths of all layers must be computed by script to guarantee **a perfectly identical slope (straight edges)**. Do not hand-write widths by eye!
- The first element of the children array is the top level (narrowest) and the last is the bottom level (widest).
- The top level usually uses `triangle` (`topWidth: 0`), and the middle and bottom levels use `trapezoid`.
- The gap is usually set to 4px to keep a tight pyramid feel.

> **Strict slope algorithm (must be implemented in the script)**:
> For the pyramid sides to form a perfect straight line, **the width increase must be strictly tied to height and gap**.
> 1. Set the overall width expansion factor `angleK` (recommended 1.5-2.5, the number of pixels the total width grows for every 1px of height).
> 2. Bottom-width formula for the current level: `width = topWidth + (height * angleK)`
> 3. Top-width formula for the next level (must account for the extra expansion caused by gap): `nextTopWidth = width + (gap * angleK)`

## Script construction template

You must run a script with `node` to generate the JSON.

```javascript
import fs from 'fs';

// 1. Set the base parameters
const GAP = 4;
const ANGLE_K = 2; // Slope factor: width grows 2px for every 1px of height
const LAYER_HEIGHT = 80;

const data = [
  { text: "Top core", fillColor: "#1F2329", textColor: "#FFFFFF" },
  { text: "Middle layer B", fillColor: "#DFF5E5", textColor: "#1F2329" },
  { text: "Middle layer A", fillColor: "#EAE2FE", textColor: "#1F2329" },
  { text: "Bottom foundation", fillColor: "#F0F4FC", textColor: "#1F2329" }
];

let currentTopWidth = 0; // initial value 0 if the top is pointed
const children = data.map((layer, index) => {
  // 2. Compute the bottom width of the current level by the formula
  const currentBottomWidth = currentTopWidth + (LAYER_HEIGHT * ANGLE_K);
  
  const node = {
    type: currentTopWidth === 0 ? "triangle" : "trapezoid",
    width: currentBottomWidth,
    topWidth: currentTopWidth,
    height: LAYER_HEIGHT,
    text: layer.text,
    textAlign: "center",
    fillColor: layer.fillColor,
    borderColor: layer.fillColor,
    borderWidth: 2,
    fontSize: 16,
    textColor: layer.textColor
  };

  // 3. Key: compute the top width of the next level. The expansion from gap must be included too!
  currentTopWidth = currentBottomWidth + (GAP * ANGLE_K);
  
  return node;
});

const output = {
  version: 2,
  nodes: [
    {
      type: "frame",
      layout: "vertical",
      alignItems: "center",
      gap: GAP,
      padding: 40,
      children: children
    }
  ]
};

fs.writeFileSync('diagram.json', JSON.stringify(output, null, 2));
```

## Pitfalls

- **Do not hand-write arbitrarily increasing widths**: the pyramid sides become a broken line instead of a straight one. You must compute them with the `angleK` formula above.
- **Missing the expansion caused by gap**: if `topWidth` of the next level simply equals the `width` of the level above, a gap produces sawtooth kinks at the joints. You must add `gap * angleK`.
- **Wrong top-to-bottom ordering**: the first of the children array is the top level (narrowest) and the last is the bottom level (widest), with width increasing in order.
- **Text overflow in the top triangle**: the usable space inside the top triangle is very small. Wrap short text manually with `\n`, and move long text beside the pyramid (wrap in an outer horizontal frame with the pyramid on the left and the description on the right)
- **Misuse for an inverted pyramid**: if the user asks for an "inverted pyramid", "funnel chart", or "a structure narrowing from top to bottom", do **not** use this file; switch to `scenes/funnel.md`

## Extensions

- **Supplementary description**: if a text description is needed alongside, wrap the outermost level in a `layout: "horizontal"` frame with the pyramid on the left and the description (text nodes arranged vertically) on the right
- **Colors**: pick a different color from the palette for each level to distinguish them (e.g. progressing blue→purple→green→yellow)
