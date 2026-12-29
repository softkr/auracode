# Fishbone diagram (cause-and-effect diagram)

> **You MUST generate the JSON with a script.** The branch angles and cause sub-bone coordinates of a fishbone diagram require trigonometric calculation, and writing the JSON by hand very easily causes overlapping nodes and connectors passing through shapes. Use the script template below.

## Content constraints

- 4-6 categories
- Causes per category ≤ 4
- Total causes ≤ 20 (if exceeded, categories MUST be merged)

## Layout selection

- **Generate coordinates with a script** (required): compute the fishbone coordinates with trigonometric functions in a .js script, and after the script outputs the JSON file, call `npx -y @larksuite/whiteboard-cli@^0.2.0` to render

## Layout rules

- The main spine is horizontally centered and extends from left to right
- Category nodes are arranged from left to right in spineX order, with odd ones (1st, 3rd, 5th...) on top and even ones (2nd, 4th...) below
- Causes of each category are evenly spaced along the slanted line (branch bone)
- The fish head (central problem) is on the right, drawn as an ellipse
- The main spine connector has an arrow pointing to the fish head; branch bone and cause sub-bone connectors use endArrow: "none"
- Cause sub-bones extend horizontally to the right side of the cause box, with Y coordinates precisely aligned

## Skeleton examples

**Alternating top and bottom**: category labels are arranged from left to right in spineX order, with odd ones (1st, 3rd, 5th...) on top and even ones (2nd, 4th...) below.

**One visual color family**: the category label, connectors and all cause nodes under the same branch MUST use the same color family (e.g. the same combination of background and border colors), to keep the style unified and the logic continuous. Predefine an array of colors and cycle through it per branch.

### Coordinate calculation script template (MUST generate strictly following this algorithm)

The Node.js script template below contains a complete dynamic layout algorithm that adapts automatically to any number of categories and causes and produces a fishbone diagram with no overlaps:

```javascript
const fs = require('fs');

const nodes = [];

// 1. Data definition (fill in according to the user request)
const categories = [
  { id: "c0", text: "Frontend code", reasons: ["Uncompressed assets", "Redundant requests", "Large images not lazy-loaded"] },
  { id: "c1", text: "Backend service", reasons: ["Slow database queries", "Cache invalidation", "Too many concurrent requests"] },
  { id: "c2", text: "Network environment", reasons: ["CDN misconfiguration", "Slow DNS resolution", "Bandwidth limits", "Network jitter"] }
];

// 2. Dynamic layout calculation
const catWidth = 120;
const catHeight = 40;
const reasonWidth = 140; // Adjust the cause box width to fit long text
const reasonHeight = 32;
const lineLength = 20; // Horizontal extension length of the cause sub-bone connector
const paddingX = 40; // Safe horizontal spacing between nodes on the same side

// Preset array of branch color families (branch bone category and its causes keep the same color family)
const branchColors = [
  { fill: "#E8F3FF", stroke: "#1664FF" }, // Blue family
  { fill: "#E6FFED", stroke: "#00B42A" }, // Green family
  { fill: "#FFF7E8", stroke: "#FF7D00" }, // Orange family
  { fill: "#FFECE8", stroke: "#F5319D" }, // Pink family
  { fill: "#F2E8FF", stroke: "#722ED1" }, // Purple family
  { fill: "#E8FFFF", stroke: "#14C9C9" }  // Cyan family
];

let maxSpineY_up = 0;
let maxSpineY_down = 0;

// Step 1: compute the internal size and relative bounding box of each category
categories.forEach((cat, index) => {
  const isTop = index % 2 === 0;
  const numReasons = cat.reasons.length;

  // Compute branch height dynamically so cause sub-bones do not overlap vertically
  // Each cause needs reasonHeight + vertical spacing (about 16)
  const requiredY = (numReasons + 1) * (reasonHeight + 16);
  const branchDY = Math.max(160, requiredY);
  const branchDX = -branchDY * 0.7; // Extend leftward while keeping a fixed slope

  cat.isTop = isTop;
  cat.branchDX = branchDX;
  cat.branchDY = branchDY;

  // Record the maximum branch height, used to compute the background height and main spine Y coordinate
  if (isTop) maxSpineY_up = Math.max(maxSpineY_up, branchDY + catHeight + 40);
  else maxSpineY_down = Math.max(maxSpineY_down, branchDY + catHeight + 40);

  // Compute the extremes of the relative bounding box of this category (relative to the spineX anchor)
  // The leftmost point may be determined by the category box or a cause box
  cat.minX = Math.min(branchDX - catWidth / 2, branchDX - lineLength - reasonWidth);
  // The rightmost point is the spine attachment point 0 or the right side of the category box
  cat.maxX = Math.max(0, branchDX + catWidth / 2);
});

// Step 2: compute the absolute X coordinate (spineX) of each category on the main spine
let currentSpineX = 100; // Initial offset
for (let i = 0; i < categories.length; i++) {
  const cat = categories[i];
  let startX = currentSpineX;

  // Keep a distance from the previous category on the same side to prevent horizontal overlap
  if (i >= 2) {
    const prevSameSideCat = categories[i - 2];
    const requiredX = prevSameSideCat.spineX + prevSameSideCat.maxX - cat.minX + paddingX;
    startX = Math.max(startX, requiredX);
  }

  // Make sure the longest branch on the left does not go past the left edge of the canvas
  if (startX + cat.minX < 50) {
    startX = 50 - cat.minX;
  }

  cat.spineX = startX;
  // Advance slightly each time so nodes on opposite sides are also a bit staggered
  currentSpineX = startX + 80;
}

// Step 3: compute the global canvas size
const lastCat = categories[categories.length - 1];
const spineY = maxSpineY_up + 50; // Derive the main spine Y coordinate dynamically
const totalWidth = lastCat.spineX + 350; // Leave room for the fish head on the right
const totalHeight = spineY + maxSpineY_down + 50;

// 4. Generate node data
// Background
nodes.push({ type: "rect", x: 0, y: 0, width: totalWidth, height: totalHeight, fillColor: "#FFFFFF", borderWidth: 0 });

// Fish head
const headWidth = 180;
const headHeight = 80;
const headX = totalWidth - headWidth - 40;
const headY = spineY - headHeight / 2;
nodes.push({ type: "ellipse", id: "head", x: headX, y: headY, width: headWidth, height: headHeight, text: "Core problem" });

// Main spine connector
const firstSpineX = categories[0].spineX + categories[0].minX;
nodes.push({
  type: "connector",
  connector: { from: { x: firstSpineX, y: spineY }, to: "head", toAnchor: "left", lineShape: "straight", endArrow: "arrow" }
});

// Iterate to generate categories and cause sub-bones
categories.forEach((cat, index) => {
  const isTop = cat.isTop;
  const branchDY = cat.branchDY;
  const branchDX = cat.branchDX;
  const color = branchColors[index % branchColors.length];

  // Category label
  const catX = cat.spineX + branchDX - catWidth / 2;
  const catY = spineY + (isTop ? -branchDY - catHeight : branchDY);

  nodes.push({
    type: "rect", id: cat.id, x: catX, y: catY, width: catWidth, height: catHeight, text: cat.text,
    fillColor: color.fill, strokeColor: color.stroke
  });
  // Branch bone connector
  nodes.push({
    type: "connector",
    connector: { from: { x: cat.spineX, y: spineY }, to: cat.id, toAnchor: isTop ? "bottom" : "top", lineShape: "straight", endArrow: "none", lineColor: color.stroke }
  });

  // Cause sub-bones
  cat.reasons.forEach((reason, rIndex) => {
    // Linear interpolation, distributed evenly along the branch bone
    const t = (rIndex + 1) / (cat.reasons.length + 1);
    const attachX = cat.spineX + branchDX * t;
    const attachY = spineY + (isTop ? -branchDY : branchDY) * t;

    // Key alignment: make sure the cause box sits entirely left of the connector and the Y center is precisely aligned
    const boxX = attachX - lineLength - reasonWidth;
    const boxY = attachY - reasonHeight / 2;

    const rId = `${cat.id}-r${rIndex}`;
    nodes.push({
      type: "rect", id: rId, x: boxX, y: boxY, width: reasonWidth, height: reasonHeight, text: reason,
      fillColor: color.fill, strokeColor: color.stroke
    });
    // Cause sub-bone connector
    nodes.push({
      type: "connector",
      connector: { from: { x: attachX, y: attachY }, to: rId, toAnchor: "right", lineShape: "straight", endArrow: "none", lineColor: color.stroke }
    });
  });
});

fs.writeFileSync('diagram.json', JSON.stringify({ version: 2, nodes }, null, 2));
```

## Connector format and cautions

All connectors use the `{ "type": "connector", "connector": { ... } }` format.
**Note: except for the main spine, all other connectors (branch bones, cause sub-bones) MUST set `"endArrow": "none"`. Otherwise they get an arrow by default, which makes the direction confusing.**

Branch bone: absolute coordinate point on the main spine → category label node:

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": "__totalWidth__", "height": "__totalHeight__" },

    { "type": "ellipse", "id": "head", "x": "__headX__", "y": "__headY__",
      "width": 180, "height": 80, "text": "[Central problem]" },

    { "type": "connector", "connector": {
      "from": { "x": "__spineStartX__", "y": "__spineY__" },
      "to": "head", "toAnchor": "left",
      "lineShape": "straight", "endArrow": "arrow"
    }},

    { "type": "rect", "id": "c0", "x": "__catX__", "y": "__catY__",
      "width": 120, "height": 40, "text": "[Category A]" },
    { "type": "connector", "connector": {
      "from": { "x": "__spineX0__", "y": "__spineY__" },
      "to": "c0", "toAnchor": "bottom",
      "lineShape": "straight", "endArrow": "none"
    }},

    { "type": "rect", "id": "c0-r0", "x": "__reasonX__", "y": "__reasonY__",
      "width": 140, "height": 32, "text": "[Cause 1]" },
    { "type": "connector", "connector": {
      "from": { "x": "__attachX__", "y": "__attachY__" },
      "to": "c0-r0", "toAnchor": "right",
      "lineShape": "straight", "endArrow": "none"
    }}
  ]
}
```

The skeleton above shows the pattern of one category (top) + one cause. A complete fishbone diagram repeats this pattern, alternating top and bottom. Each category may have several causes, placed by even interpolation along the branch bone.

## Pitfalls

- **Code generation**: you must use a script with a dynamic anti-overlap algorithm to compute coordinates and output JSON.
- **Preventing branch bone overlap**: adjacent branch bones and cause boxes on the same side must have no crossing at all.
- **Adaptive height**: when there are many causes, the branch bone automatically lengthens to hold all sub-bones.
- **Horizontal cause sub-bones**: the attachment point on the right side of the cause box must have the same Y coordinate as the connector start point.
- **No arrows**: the branch connectors and sub-bone connectors of all categories must have arrows turned off.
- **Same color family**: the branch bone, category label node, cause sub-bone nodes and connectors of one branch must use colors of the same family to keep visual continuity.
