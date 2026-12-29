# Line chart

## Content constraints

- Data points ≤ 15
- The Y axis must be labeled with a unit (e.g. "10k KRW", "%")
- Line series ≤ 3 (more becomes too dense to read)

## Layout selection

- **Generate coordinates with a script** (recommended): compute the data point coordinates and line paths with a .js script, have the script output a JSON file, then call `npx -y @larksuite/whiteboard-cli@^0.2.0` to render it

## Layout rules

- In the whiteboard coordinate system downward is positive on the Y axis, so the "bottom origin" of the chart has the largest Y value and Y decreases as data points sit higher
- Mark data points with small ellipses (width: 12, height: 12)
- Connect adjacent data points with straight connectors, endArrow: "none"
- Coordinate axes are straight connectors with an arrow at the end (endArrow: "arrow")
- Grid lines are dashed connectors (lineStyle: "dashed", endArrow: "none")
- Tick marks are short horizontal connectors (endArrow: "none")
- Place value labels above the data points
- Place category labels below the X axis, centered on the data points

## Coordinate and size calculation guide

In the whiteboard coordinate system, **right is positive on the X axis and down is positive on the Y axis**. The "bottom origin" of the chart has the largest Y coordinate, and the Y coordinate decreases as data points sit higher.

1. **Determine the chart area**:
   - Set the chart area height `chartHeight` and width `chartWidth`
   - Set the bottom-left origin `(originX, originY)`
   - Example: originX=80, originY=480, chartWidth=900, chartHeight=400
2. **Adapt the Y axis range**:
   - Find the data minimum `dataMin` and maximum `dataMax`
   - yMin does not have to be 0: if the data clusters around 80-120, starting the Y axis at 0 squeezes the line into a narrow area at the top
   - Recommended: yMin = round down to a suitable tick (e.g. dataMin=82 → yMin=80), yMax = round up (e.g. dataMax=118 → yMax=120)
   - When data variation is very small (e.g. 98-102), widen the range somewhat so the line is not too flat
3. **Compute data point coordinates**:
   - X coordinate: distribute evenly across the available width. `pointX = originX + (i / (pointCount - 1)) * chartWidth`
   - Y coordinate: map proportionally to the height. `pointY = originY - ((value - yMin) / (yMax - yMin)) * chartHeight`
   - ellipse placement: `ellipseX = pointX - 6, ellipseY = pointY - 6` (centers the circle on the data point)
4. **Connection logic**:
   - Connect adjacent data points with straight connectors
   - `from` = (pointX, pointY) of point[i], `to` = (pointX, pointY) of point[i+1]
   - startArrow: "none", endArrow: "none"
5. **Compute Y axis ticks**:
   - Divide yMin through yMax evenly into 4-5 ticks
   - Y coordinate of each tick: `gridY = originY - ((tickValue - yMin) / (yMax - yMin)) * chartHeight`

## Complete JSON example

Example below: 4 data points, data [120, 200, 150, 180], yMin=100, yMax=220, originX=80, originY=480, chartWidth=900, chartHeight=400.

- Ticks: 100, 130, 160, 190, 220 (one step every 30)
- Point 0 (120): pointX=80, pointY=480-((120-100)/120)*400=480-66.7=413
- Point 1 (200): pointX=80+300=380, pointY=480-((200-100)/120)*400=480-333.3=147
- Point 2 (150): pointX=80+600=680, pointY=480-((150-100)/120)*400=480-166.7=313
- Point 3 (180): pointX=80+900=980, pointY=480-((180-100)/120)*400=480-266.7=213

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": 1100, "height": 580 },

    { "type": "text", "x": 80, "y": 10, "width": 900, "height": "fit-content",
      "text": "Quarterly sales trend", "fontSize": 24, "textAlign": "center" },

    { "type": "text", "x": 10, "y": 40, "width": 60, "height": "fit-content",
      "text": "10k CNY", "fontSize": 12, "textAlign": "center" },

    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 480 }, "to": { "x": 80, "y": 55 },
      "lineShape": "straight", "lineWidth": 2, "endArrow": "arrow"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 480 }, "to": { "x": 1000, "y": 480 },
      "lineShape": "straight", "lineWidth": 2, "endArrow": "arrow"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 480 }, "to": { "x": 80, "y": 480 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 470, "width": 50, "height": 20,
      "text": "100", "fontSize": 12, "textAlign": "right" },

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 380 }, "to": { "x": 80, "y": 380 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 370, "width": 50, "height": 20,
      "text": "130", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 380 }, "to": { "x": 980, "y": 380 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 280 }, "to": { "x": 80, "y": 280 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 270, "width": 50, "height": 20,
      "text": "160", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 280 }, "to": { "x": 980, "y": 280 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 180 }, "to": { "x": 80, "y": 180 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 170, "width": 50, "height": 20,
      "text": "190", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 180 }, "to": { "x": 980, "y": 180 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 80 }, "to": { "x": 80, "y": 80 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 70, "width": 50, "height": 20,
      "text": "220", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 80 }, "to": { "x": 980, "y": 80 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 413 }, "to": { "x": 380, "y": 147 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 380, "y": 147 }, "to": { "x": 680, "y": 313 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 680, "y": 313 }, "to": { "x": 980, "y": 213 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "ellipse", "id": "pt-0", "x": 74, "y": 407,
      "width": 12, "height": 12 },
    { "type": "text", "x": 55, "y": 383,
      "width": 50, "height": 20,
      "text": "120", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 50, "y": 490,
      "width": 60, "height": 30,
      "text": "Q1", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-1", "x": 374, "y": 141,
      "width": 12, "height": 12 },
    { "type": "text", "x": 355, "y": 117,
      "width": 50, "height": 20,
      "text": "200", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 350, "y": 490,
      "width": 60, "height": 30,
      "text": "Q2", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-2", "x": 674, "y": 307,
      "width": 12, "height": 12 },
    { "type": "text", "x": 655, "y": 283,
      "width": 50, "height": 20,
      "text": "150", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 650, "y": 490,
      "width": 60, "height": 30,
      "text": "Q3", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-3", "x": 974, "y": 207,
      "width": 12, "height": 12 },
    { "type": "text", "x": 955, "y": 183,
      "width": 50, "height": 20,
      "text": "180", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 950, "y": 490,
      "width": 60, "height": 30,
      "text": "Q4", "fontSize": 14, "textAlign": "center" }
  ]
}
```

Coordinate derivation check:
- Point 0 (Q1, 120): pointX = 80 + (0/3)*900 = 80, pointY = 480 - ((120-100)/120)*400 = 413
- Point 1 (Q2, 200): pointX = 80 + (1/3)*900 = 380, pointY = 480 - ((200-100)/120)*400 = 147
- Point 2 (Q3, 150): pointX = 80 + (2/3)*900 = 680, pointY = 480 - ((150-100)/120)*400 = 313
- Point 3 (Q4, 180): pointX = 80 + (3/3)*900 = 980, pointY = 480 - ((180-100)/120)*400 = 213
- ellipse placement: ellipseX = pointX - 6, ellipseY = pointY - 6

## Pitfalls

- Unsuitable Y axis range: if the data clusters around 80-120 and the Y axis runs from 0 to 120, the line is squeezed into a narrow area at the top, so set yMin close to the data minimum
- No unit label on the Y axis, so readers cannot understand what the values mean
- If data points are too dense, labels hide each other (beyond 10 points, consider labeling every other one)
- Forgetting to set endArrow: "none" on line segments gives them arrows by default
- With multiple series, similar line colors are hard to tell apart. Use different color families with high contrast
