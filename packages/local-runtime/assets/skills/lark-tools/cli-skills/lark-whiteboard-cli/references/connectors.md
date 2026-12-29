# Connector system

## Connector strategy

| Number of connectors | Strategy |
|--------|------|
| ≤8 | Draw them one by one |
| 9-15 | Representative connectors (pick 1-2 nodes per layer and connect them to the next layer)|
| >15 | Layer-to-layer connections, or fall back to simplified groups |

When a node has 3 or more connectors: incoming lines from the top, outgoing lines from the bottom, and spread multiple lines on the same side in different directions.

---

## A connector MUST be placed in the root nodes array

```typescript
// Wrong: connector placed inside frame children
{ type: 'frame', children: [
  { type: 'connector', ... }  // Causes a Schema error or fails to connect!
]}

// Correct: connector placed in the root nodes array
const doc: WBDocument = {
  version: 2,
  nodes: [
    { type: 'frame', id: 'box', ... },
    { type: 'connector', ... },  // Must be at the same level as the top-level frame
  ],
};
```

---

## Arrow defaults

- When `endArrow` is omitted, it defaults to `'arrow'` (that is, the end of a connector has an arrow by default).
- When `startArrow` is omitted, it defaults to `'none'` (that is, the start of a connector has no arrow by default).

---

## Connector tips

```typescript
// Automatic routing (recommended): specify only node ids (the engine infers the best exit direction) and use the polyline or rightAngle shape
// As long as waypoints are not passed, the engine tries to avoid obstacles automatically and generates a bent line.
{ type: 'connector', connector: {
  from: 'a', to: 'b', // fromAnchor and toAnchor can also be omitted so the engine finds the shortest path itself
  lineShape: 'polyline', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}

// Exact coordinates (for annotation arrows)
{ type: 'connector', connector: {
  from: { x: 150, y: 200 }, to: 'b', toAnchor: 'left',
  lineShape: 'curve', lineColor: '#BBBFC4', lineWidth: 2,
  lineStyle: 'dashed', endArrow: 'triangle' }}

// Manual control of the waypoints path points (use only when a fixed route must be forced or automatic routing does not behave as expected)
// Note: once waypoints are provided, the engine strictly follows these points and no longer avoids obstacles automatically.
{ type: 'connector', connector: {
  from: { x: 300, y: 140 }, to: { x: 300, y: 340 },
  waypoints: [{ x: 350, y: 140 }, { x: 350, y: 340 }],
  lineShape: 'polyline', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}

// Drawing coordinate axes/number lines (MUST use straight, to stop tick labels from triggering automatic avoidance and bending the line)
{ type: 'connector', connector: {
  from: { x: 100, y: 400 }, to: { x: 600, y: 400 },
  lineShape: 'straight', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}
```

> [!IMPORTANT]
> **1. Shape selection requirements (core)**, the `lineShape` type must be made explicit:
> - **`'polyline'` (rounded polyline)**: **the default first choice**. Suited to most scenes such as flowcharts and architecture diagrams. Supports the **automatic routing and obstacle avoidance** of the engine (only `from` and `to` need to be specified).
> - **`'rightAngle'` (right-angle polyline)**: suited to scenes that explicitly require a "bus/right-angle convention" or strict alignment of tree hierarchies. Likewise supports **automatic routing and avoidance**.
> - **`'straight'` (straight line)**: not affected by automatic avoidance; suited to scenes such as **coordinate axes, number lines, geometric shape borders and direct pointing relationships**, where the line must be perfectly straight and no detour or bend is allowed.
> - **`'curve'` (curve)**: suited to elegant cross-layer connections (S-shaped bends), freely spreading mind map branches, or annotation arrows.
> - **Note**: choose the most suitable `lineShape` according to the chart type and context you are currently drawing. Do not blindly use `polyline` for everything; for example, when drawing a coordinate system you MUST switch to `straight`.
> **2. Spacing requirement**: the gap between cards linked by a connector must be ≥ 40, otherwise the arrow is squeezed into the slit and hard to see.
> **3. Top-level constraint**: a `connector` MUST be placed directly in `WBDocument.nodes`; nesting it inside `children` is **strictly forbidden**. Declaring all connectors together at the end of the data is recommended.
>
> [!TIP]
> **Automatic routing vs manual control**
> - **Rely on automatic routing first**: for `'polyline'` and `'rightAngle'`, the engine plans the path automatically and tries to avoid obstacles (`fromAnchor` and `toAnchor` can also be omitted, and the engine infers the best exit direction). This is the most recommended way.
> - **When to compute waypoints manually**: specify the coordinate sequence yourself with `waypoints` **only when necessary** (for example, automatic routing does not behave as expected, or the line must take a particular shape around particular elements).
>
> **Connector labels**
> - **Connector description text**: when a text description is needed, mark it with `label`.

---

## Anchor direction rules

An anchor (top/right/bottom/left) indicates which side of the node the connector leaves from; the directions mean the same as the four sides of a CSS border.

**Note: since automatic routing currently supports omitting anchors and letting the engine infer them, the following rules mainly apply when you want to force the exit direction or use straight lines/curves.**

Choose anchors by the relative position of the two nodes: if the target is below, use `fromAnchor: 'bottom'` + `toAnchor: 'top'`; if the target is to the right, use `fromAnchor: 'right'` + `toAnchor: 'left'`. If you specify anchors manually, they must match the actual relative position of the nodes, otherwise the connector may loop around in the opposite direction.

**Common anchor binding patterns**:
- **Horizontal progression within the same layer** (target directly to the right): `fromAnchor: "right"` -> `toAnchor: "left"`
- **Vertical downward progression** (target directly below): `fromAnchor: "bottom"` -> `toAnchor: "top"`
- **Diagonal progression across layers** (target at lower left or lower right): the first choice is **`fromAnchor: "bottom"` -> `toAnchor: "top"`**. Since the segment itself has a gravity tendency, leaving from the bottom and curving into the top of the next layer matches the big S-shaped bend of a pipeline perfectly and draws the most elegant, smooth cross-layer curve. **Avoid** bridging with left and right anchors.
- **Counter-flow return** (spreading at the bottom and pointing back to the origin at the top): the first choice is **`fromAnchor: "top"` -> `toAnchor: "bottom"`** combined with `lineStyle: "dashed"`.
