# Growth flywheel diagram (Flywheel)

> **You MUST generate the JSON with a script.** A flywheel diagram requires polar coordinate calculation of stage label positions and SVG ring cutting, and writing the JSON by hand cannot implement the concentric ring structure correctly. Use the script template below.

## Content constraints

- 4-6 stages, with a short label per stage (title + optional subtitle/desc)
- Place the flywheel theme title in the center

## Layout selection

- **Generate coordinates with a script** (required): compute stage label positions in polar coordinates and the SVG ring cuts in a .js script, and after the script outputs the JSON file, call `npx -y @larksuite/whiteboard-cli@^0.2.0` to render

## Layout rules

- Build the ring by concentric circle occlusion: big circle (base color) + small circle (white mask) + center text
- The order of the nodes array determines z-index: big circle -> small circle -> center text -> SVG cuts -> outer cards
- Stage labels are distributed evenly outside the ring, each at the same distance from the circle center
- Cut the ring with SVG polylines to form segments + a sense of arrow direction
- With many stages, enlarge the radius dynamically, reduce the arrow bend angle and narrow the text containers

### Concentric circle occlusion in detail

Draw a big circle (the base color of the flywheel), then draw a small circle at its exact center (filled white `#FFFFFF`). Set `borderWidth: 0` on both circles and form the ring by overlapping occlusion.

Layer order in the nodes array (MUST be followed strictly):

1. **Bottom big circle** (`type: 'ellipse'`, color fill, `borderWidth: 0`)
2. **Mask small circle** (`type: 'ellipse'`, white fill, `borderWidth: 0`)
3. **Center text** — MUST be added after both circles. Otherwise the white small circle covers it
4. **SVG cutting arrows** — overlaid on the ring, cutting segments with thick white polylines
5. **Outer stage cards** — positions computed in polar coordinates

### Cutting segments with SVG arrow lines

Insert an `svg` node that fills the big circle area, compute the coordinates of each segment boundary in polar coordinates, and draw thick lines in the same color as the background (white, 20px+ wide) with `<polyline>`. The lines run from the edge of the inner circle through the edge of the big circle, bending at an angle as they pass (the `da` argument), which visually "cuts" the ring and creates a sense of arrow direction.

### Outer text wrap-around layout

- Compute the center angle of each segment with polar coordinates `x = cx + R * cos(θ)`
- Place a `frame` container (`layout: 'vertical'`) at the computed coordinate point
- A `text` node inside an outer text container cannot use `width: 'fill-container'`; it must be given a fixed width together with `height: 'fit-content'`

### Dynamic scaling optimization (required when the number of stages is >= 8)

When there are many stages (8, 12, or 16 or more), you MUST adjust dynamically:

- **Enlarge the canvas and ring radius**: the more nodes, the longer the circumference needed to hold the outer text. Increase `rOut` and `rIn` appropriately (e.g. with 16 stages `rOut` can be set to 400+) and enlarge `cx`/`cy` accordingly so nothing goes past the boundary
- **Reduce the arrow cutting angle**: as segments increase, the angle per segment shrinks, so keeping the default bend angle makes the gaps too large. Reduce `da` (e.g. `da = 4`)
- **Narrow the outer text containers**: narrow `boxWidth` and reduce the font size so adjacent text boxes do not cover each other

## Skeleton examples

This scene MUST be generated with a .js script. The Agent only needs to modify the `stages` array and `centerTitle`/`centerSubtitle`; all other coordinates are computed automatically.

```javascript
const { writeFileSync } = require('fs');

// ══════════════════════════════════════════════════════════════
// Modify only here -- enter the stage data and center title the user asked for
// ══════════════════════════════════════════════════════════════

const centerTitle = '{{CENTER_TITLE}}';
const centerSubtitle = '{{CENTER_SUBTITLE}}'; // Optional, leave as an empty string if not needed

const stages = [
  { title: '{{STAGE_1}}', subtitle: '{{SUB_1}}', desc: '{{DESC_1}}' },
  { title: '{{STAGE_2}}', subtitle: '{{SUB_2}}', desc: '{{DESC_2}}' },
  { title: '{{STAGE_3}}', subtitle: '{{SUB_3}}', desc: '{{DESC_3}}' },
  { title: '{{STAGE_4}}', subtitle: '{{SUB_4}}', desc: '{{DESC_4}}' },
];

// ══════════════════════════════════════════════════════════════
// Below is automatic calculation logic; no need to modify
// ══════════════════════════════════════════════════════════════

// --- Layout parameters ---
const numSegments = stages.length;
const cx = 600, cy = 450; // Canvas center
const rOut = 240, rIn = 160; // Outer and inner circle radii
const textDist = rOut + 40; // Distance from the circle center to the text
const boxWidth = 220; // Outer text card width
const boxHeight = 80; // Estimated height (for offset calculation)
const da = 8; // Arrow bend angle

const nodes = [];

// --- Layer 1: bottom big circle (ring base color) ---
nodes.push({
  type: 'ellipse',
  x: cx - rOut, y: cy - rOut,
  width: rOut * 2, height: rOut * 2,
  borderWidth: 0,
});

// --- Layer 2: mask small circle (white) ---
nodes.push({
  type: 'ellipse',
  x: cx - rIn, y: cy - rIn,
  width: rIn * 2, height: rIn * 2,
  borderWidth: 0,
});

// --- Layer 3: center text (MUST come after both circles) ---
nodes.push({
  type: 'text',
  x: cx - rIn, y: cy - (centerSubtitle ? 30 : 20),
  width: rIn * 2, height: 'fit-content',
  text: [{ content: centerTitle, bold: true, fontSize: 32 }],
  textAlign: 'center',
});
if (centerSubtitle) {
  nodes.push({
    type: 'text',
    x: cx - rIn, y: cy + 20,
    width: rIn * 2, height: 'fit-content',
    text: [{ content: centerSubtitle, fontSize: 18 }],
    textAlign: 'center',
  });
}

// --- Layer 4: SVG cutting arrows ---
let svg = `<svg viewBox="0 0 ${rOut * 2} ${rOut * 2}" xmlns="http://www.w3.org/2000/svg">`;
for (let i = 0; i < numSegments; i++) {
  const a = -90 + i * (360 / numSegments);
  const rad = (a * Math.PI) / 180;
  const radMid = ((a + da) * Math.PI) / 180;
  const R1 = rIn - 5, R2 = rOut + 5, Rm = (rIn + rOut) / 2;
  const x1 = rOut + R1 * Math.cos(rad), y1 = rOut + R1 * Math.sin(rad);
  const x2 = rOut + Rm * Math.cos(radMid), y2 = rOut + Rm * Math.sin(radMid);
  const x3 = rOut + R2 * Math.cos(rad), y3 = rOut + R2 * Math.sin(rad);
  svg += `<polyline points="${x1},${y1} ${x2},${y2} ${x3},${y3}" stroke="#FFFFFF" stroke-width="20" fill="none" stroke-linejoin="round" stroke-linecap="round" />`;
}
svg += `</svg>`;
nodes.push({
  type: 'svg',
  x: cx - rOut, y: cy - rOut,
  width: rOut * 2, height: rOut * 2,
  svg: { code: svg },
});

// --- Layer 5: outer stage cards (positions computed in polar coordinates) ---
for (let i = 0; i < numSegments; i++) {
  const stage = stages[i];
  const a = -90 + (360 / numSegments) / 2 + i * (360 / numSegments);
  const rad = (a * Math.PI) / 180;
  const tx = cx + textDist * Math.cos(rad);
  const ty = cy + textDist * Math.sin(rad);

  // Dynamic offset: push the text box outward according to the angle
  let offsetX = 0, offsetY = 0;
  if (Math.cos(rad) > 0.1) offsetX = 0;
  else if (Math.cos(rad) < -0.1) offsetX = -boxWidth;
  else offsetX = -boxWidth / 2;
  if (Math.sin(rad) > 0.1) offsetY = 0;
  else if (Math.sin(rad) < -0.1) offsetY = -boxHeight;
  else offsetY = -boxHeight / 2;

  const textW = boxWidth - 24; // Card padding 12 * 2
  nodes.push({
    type: 'frame',
    x: tx + offsetX, y: ty + offsetY,
    width: boxWidth, height: 'fit-content',
    layout: 'vertical', gap: 8, padding: 12,
    alignItems: 'start',
    borderWidth: 2, borderRadius: 8,
    children: [
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.title, bold: true, fontSize: 18 }], textAlign: 'left' },
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.subtitle, fontSize: 14 }], textAlign: 'left' },
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.desc, fontSize: 12 }], textAlign: 'left' },
    ],
  });
}

// --- Chart title ---
nodes.push({
  type: 'text',
  x: cx - rOut - 100, y: 30,
  width: (rOut + 100) * 2, height: 'fit-content',
  text: [{ content: centerTitle, bold: true, fontSize: 24 }],
  textAlign: 'center',
});

writeFileSync('diagram.json', JSON.stringify({ version: 2, nodes }, null, 2));
```

## Pitfalls

- **Center text hidden by the SVG**: the center text node must be added after the big and small circles and before the SVG so that z-index is correct
- **No direction arrows**: the SVG polyline cutting lines must have an angle bend (the da argument) to create a clockwise/counterclockwise arrow feel
- **Asymmetric label positions**: outer cards must be distributed evenly with the polar coordinate formula `x = cx + R * cos(θ)`, not placed by hand
- **Outer text container deadlock**: text nodes inside a `layout: 'vertical'` frame cannot use `width: 'fill-container'`; a fixed width must be specified
