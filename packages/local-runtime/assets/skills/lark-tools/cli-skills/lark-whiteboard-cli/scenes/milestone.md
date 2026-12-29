# Milestone timeline (Milestone)

## Content constraints

- 4-8 nodes
- Per node: title + date + optional description
- Time increases from left to right

## Layout selection

Choose one of two approaches as needed:

1. **Horizontal timeline**: horizontal frame, nodes divided evenly
2. **Alternating above and below**: absolute positioning, nodes placed alternately above and below the time axis (more compact when there are many nodes)

## Structural features

- **Centered title**: place the chart title at the top
- **Year/time axis band**: arrow-shaped color blocks carry the years, increasing in time order from left to right
- **Milestone cards**: dashed rounded cards below hold the title and description
- **Strict alignment**: the year band and its card have the same width and are aligned left and right
- **Text hierarchy**: bold title on top, smaller and lighter description below, center-aligned

## Layout rules

- Mainly absolute positioning (`layout: "none"`); node positions carry the meaning of the time sequence
- First decide the number of milestones and compute an evenly spaced sequence of x coordinates
- The time axis runs through all nodes as a connector
- Connect nodes to the time axis with short vertical lines
- Consistent horizontal spacing between nodes
- Year band width = card width, uniform vertical spacing
- Leave ample whitespace between the title and the year area

## Skeleton examples

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "x": 0, "y": 0,
      "width": 1200, "height": 360,
      "layout": "none",
      "children": [
        {
          "type": "text",
          "x": 300, "y": 12,
          "width": 600, "height": "fit-content",
          "text": [{ "content": "{{CHART_TITLE}}", "bold": true, "fontSize": 24 }],
          "textAlign": "center"
        },

        {
          "type": "svg",
          "x": 50, "y": 56,
          "width": 190, "height": 36,
          "svg": {
            "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 190 36\"><polygon points=\"0,0 170,0 190,18 170,36 0,36\"/></svg>"
          }
        },
        {
          "type": "text",
          "x": 50, "y": 64,
          "width": 190, "height": "fit-content",
          "text": "{{DATE_1}}",
          "textAlign": "center"
        },
        {
          "type": "rect",
          "x": 50, "y": 132,
          "width": 190, "height": 120,
          "borderDash": "dashed",
          "borderRadius": 8
        },
        {
          "type": "text",
          "x": 50, "y": 150,
          "width": 190, "height": "fit-content",
          "text": [{ "content": "{{MILESTONE_1_TITLE}}", "bold": true, "fontSize": 16 }],
          "textAlign": "center"
        },
        {
          "type": "text",
          "x": 50, "y": 180,
          "width": 190, "height": "fit-content",
          "text": "{{MILESTONE_1_DESC}}",
          "fontSize": 13,
          "textAlign": "center"
        },

        {
          "type": "svg",
          "x": 290, "y": 56,
          "width": 190, "height": 36,
          "svg": {
            "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 190 36\"><polygon points=\"0,0 170,0 190,18 170,36 0,36\"/></svg>"
          }
        },
        {
          "type": "text",
          "x": 290, "y": 64,
          "width": 190, "height": "fit-content",
          "text": "{{DATE_2}}",
          "textAlign": "center"
        },
        {
          "type": "rect",
          "x": 290, "y": 132,
          "width": 190, "height": 120,
          "borderDash": "dashed",
          "borderRadius": 8
        },
        {
          "type": "text",
          "x": 290, "y": 150,
          "width": 190, "height": "fit-content",
          "text": [{ "content": "{{MILESTONE_2_TITLE}}", "bold": true, "fontSize": 16 }],
          "textAlign": "center"
        },
        {
          "type": "text",
          "x": 290, "y": 180,
          "width": 190, "height": "fit-content",
          "text": "{{MILESTONE_2_DESC}}",
          "fontSize": 13,
          "textAlign": "center"
        }
      ]
    }
  ]
}
```

## Pitfalls

- **Too many nodes causing crowding**: with more than 6 nodes, consider the alternating above/below layout or a wider canvas
- **Rightmost node overlapping the end of the time axis**: x + width of the last node must not exceed the canvas boundary
- **Year band and card misaligned**: the year band and card must have exactly the same x and width
