# Funnel chart (Funnel)

## Content constraints

- 3-6 stages
- One line of label + value per stage (e.g. "{{STAGE_NAME}} ({{PERCENTAGE}})")
- Keep the text as short as possible. Move long text beside the funnel and keep only the core short text inside the shapes

## Layout selection

Absolute positioning. Arrange `trapezoid` / `triangle` nodes from widest to narrowest, with height set to `fit-content`.

## Layout rules

- Center the outer frame with `layout: "vertical"` + `alignItems: "center"`
- The widths of all layers must be computed by script to guarantee **a perfectly identical slope (straight edges)**. Do not hand-write widths by eye!
- 0-8px gap between layers (tight stacking looks best), width decreasing from top to bottom. Note that the first element of the children array is the top layer (the widest)
- Every shape node must set `"vFlip": false` (the engine flips upward by default, but a funnel must point downward)
- Note: because `vFlip: false` and this is an inverted pyramid, what `topWidth` actually controls is the **narrower bottom edge** of each funnel layer. The bottom layer can be narrowed to a point with `triangle` (`topWidth: 0`), or can keep using `trapezoid` to retain a flat bottom.

> **Strict slope algorithm (must be implemented in the script)**:
> For the funnel sides to form a perfect straight line, **the width reduction must be strictly tied to height and gap**.
> 1. Set the overall width shrink factor `angleK` (recommended 1.5-2.5, the number of pixels the total width shrinks for every 1px of height).
> 2. Since it narrows from top to bottom, the formula is a subtraction: `bottomWidth(i.e. the topWidth property) = currentWidth - (height * angleK)`
> 3. Top-width formula for the next layer (must account for the extra shrink caused by gap): `nextLayerWidth = bottomWidth - (gap * angleK)`

## Script construction template

You must run a script with `node` to generate the JSON.

```javascript
import fs from 'fs';

// 1. Set the base parameters
const GAP = 4;
const ANGLE_K = 2; // Slope factor: width shrinks 2px for every 1px down in height
const LAYER_HEIGHT = 80;

const data = [
  { text: "Impressions (100%)", fillColor: "#F0F4FC", textColor: "#1F2329" },
  { text: "Clicks (50%)", fillColor: "#EAE2FE", textColor: "#1F2329" },
  { text: "Add to cart (20%)", fillColor: "#DFF5E5", textColor: "#1F2329" },
  { text: "Purchase (5%)", fillColor: "#1F2329", textColor: "#FFFFFF" }
];

// Compute the initial width of the first layer (ensures the bottom layer shrinks to 0 or a flat bottom)
// Back-calculation: startWidth = bottom width of the last layer + total height consumption + total gap consumption
const totalHeightLoss = data.length * LAYER_HEIGHT * ANGLE_K;
const totalGapLoss = (data.length - 1) * GAP * ANGLE_K;
// Make the bottom layer a point (bottom width 0)
let currentWidth = 0 + totalHeightLoss + totalGapLoss;

const children = data.map((layer, index) => {
  // 2. Compute the current layer's bottom width by the formula (the node's topWidth property)
  const currentBottomWidth = currentWidth - (LAYER_HEIGHT * ANGLE_K);
  
  const node = {
    type: currentBottomWidth <= 0 ? "triangle" : "trapezoid",
    width: currentWidth,
    // Note: in a funnel, topWidth means the narrow bottom edge! If <=0, use triangle
    topWidth: Math.max(0, currentBottomWidth), 
    height: LAYER_HEIGHT,
    vFlip: false, // must be false
    text: layer.text,
    textAlign: "center",
    fillColor: layer.fillColor,
    borderColor: layer.fillColor,
    borderWidth: 2,
    fontSize: 16,
    textColor: layer.textColor
  };

  // 3. Key: compute the top width of the next layer. The inward shrink from gap must be subtracted!
  currentWidth = currentBottomWidth - (GAP * ANGLE_K);
  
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

- **Do not hand-write arbitrarily decreasing widths**: the funnel sides become a broken line instead of a straight one. You must compute them with the `angleK` formula above.
- **Missing the shrink caused by gap**: if `width` of the next layer simply equals the `topWidth` of the layer above, a gap produces sawtooth kinks at the joints. You must subtract `gap * angleK`.
- **vFlip not set**: omitting `"vFlip": false` flips the trapezoids upward, giving a wrong funnel shape
- **Text overflow in the bottom layer**: lower layers are narrower and have less space. Wrap short text with `\n`, and move long text beside the funnel (wrap in an outer `layout: "horizontal"` frame with the funnel on one side and the description on the other)
