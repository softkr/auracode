# Column chart

## Content constraints

- Data points ≤ 12
- Use the same color for the same data series (do not color each column differently)
- The Y axis MUST be labeled with a unit (e.g. "10k CNY", "visits")

## Layout selection

- **Generate coordinates with a script** (recommended): compute column positions and heights with a .js script, and after the script outputs the JSON file, call `npx -y @larksuite/whiteboard-cli@^0.2.0` to render
- **Hand-write absolute positioning**: simple column charts (≤ 5 columns) can have their coordinates written by hand

## Layout rules

- In the whiteboard coordinate system the Y axis is positive downward, so the "bottom origin" of the chart has the largest Y value, and Y decreases as columns grow upward
- Columns have equal width and spacing, with their bottoms aligned to the X axis
- Column height: `height = (value / maxValue) * chartHeight`
- Column Y coordinate: `y = originY - height`
- Coordinate axes are straight connectors with an arrow at the end (endArrow: "arrow")
- Grid lines are dashed connectors (lineStyle: "dashed", endArrow: "none")
- Tick marks are short horizontal connectors (endArrow: "none")
- Place value labels above the top of each column
- Place category labels below the X axis, centered on the column

## Coordinate and size calculation guide

In the whiteboard coordinate system, **the X axis is positive to the right and the Y axis is positive downward**. So the "bottom origin" of the chart actually has the largest Y coordinate, and the Y coordinate keeps decreasing as shapes grow upward.

1. **Determine the chart area**:
   - Set the chart area height `chartHeight` and width `chartWidth`
   - Set the bottom-left origin `(originX, originY)`
   - Example: originX=80, originY=480, chartWidth=1000, chartHeight=400
2. **Y axis mapping (computing heights)**:
   - Find the maximum data value `maxValue`
   - Round maxValue up to a "clean tick" (e.g. data maximum 190 → maxValue is 200)
   - Column height: `height = (value / maxValue) * chartHeight`
   - Column Y coordinate: `y = originY - height`
3. **X axis mapping (computing widths and X coordinates)**:
   - Divide chartWidth equally by the number of data items: `slotWidth = chartWidth / barCount`
   - Set the column spacing `barGap` (25%-30% of slotWidth recommended)
   - Column width: `barWidth = slotWidth - barGap`
   - X coordinate of the i-th column: `x = originX + i * slotWidth + barGap / 2`
4. **Y axis tick calculation**:
   - Divide 0 to maxValue equally into 4-6 ticks
   - Y coordinate of each tick: `gridY = originY - (tickValue / maxValue) * chartHeight`
   - Tick marks: a short horizontal line from (originX-10, gridY) to (originX, gridY)
   - Grid lines: a dashed line from (originX, gridY) to (originX+chartWidth, gridY)

## Complete JSON example

Example below: 3 columns, data [120, 200, 150], maxValue=200, originX=80, originY=480, chartWidth=900, chartHeight=400.

- slotWidth = 900 / 3 = 300
- barGap = 80, barWidth = 220
- Ticks: 0, 50, 100, 150, 200 (one step per 50, gridInterval = 80px)

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": 1100, "height": 580 },

    { "type": "text", "x": 80, "y": 10, "width": 900, "height": "fit-content",
      "text": "Quarterly sales comparison", "fontSize": 24, "textAlign": "center" },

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
      "text": "0", "fontSize": 12, "textAlign": "right" },

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 400 }, "to": { "x": 80, "y": 400 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 390, "width": 50, "height": 20,
      "text": "50", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 400 }, "to": { "x": 980, "y": 400 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 320 }, "to": { "x": 80, "y": 320 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 310, "width": 50, "height": 20,
      "text": "100", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 320 }, "to": { "x": 980, "y": 320 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 240 }, "to": { "x": 80, "y": 240 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 230, "width": 50, "height": 20,
      "text": "150", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 240 }, "to": { "x": 980, "y": 240 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 160 }, "to": { "x": 80, "y": 160 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 150, "width": 50, "height": 20,
      "text": "200", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 160 }, "to": { "x": 980, "y": 160 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "rect", "id": "bar-0", "x": 120, "y": 240,
      "width": 220, "height": 240, "borderRadius": 4 },
    { "type": "text", "x": 120, "y": 215,
      "width": 220, "height": 20,
      "text": "120", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 120, "y": 490,
      "width": 220, "height": 30,
      "text": "Q1", "fontSize": 14, "textAlign": "center" },

    { "type": "rect", "id": "bar-1", "x": 420, "y": 80,
      "width": 220, "height": 400, "borderRadius": 4 },
    { "type": "text", "x": 420, "y": 55,
      "width": 220, "height": 20,
      "text": "200", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 420, "y": 490,
      "width": 220, "height": 30,
      "text": "Q2", "fontSize": 14, "textAlign": "center" },

    { "type": "rect", "id": "bar-2", "x": 720, "y": 180,
      "width": 220, "height": 300, "borderRadius": 4 },
    { "type": "text", "x": 720, "y": 155,
      "width": 220, "height": 20,
      "text": "150", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 720, "y": 490,
      "width": 220, "height": 30,
      "text": "Q3", "fontSize": 14, "textAlign": "center" }
  ]
}
```

Coordinate derivation check:
- bar-0 (120): height = (120/200)*400 = 240, y = 480-240 = 240
- bar-1 (200): height = (200/200)*400 = 400, y = 480-400 = 80
- bar-2 (150): height = (150/200)*400 = 300, y = 480-300 = 180
- bar-0 x = 80 + 0*300 + 80/2 = 120, bar-1 x = 80 + 1*300 + 40 = 420, bar-2 x = 80 + 2*300 + 40 = 720

## Pitfalls

- Using multiple colors in a single series (unprofessional): all columns of the same data series must use the same color
- No unit label on the Y axis, so readers cannot understand what the values mean
- Uneven column spacing (the script must compute barGap uniformly)
- Arrows mistakenly attached to Y axis tick marks and grid lines
- Forgetting the arrows on the coordinate axes
