# Flowchart (Flowchart)

Applies to: all kinds of business flow diagrams, decision trees, approval flows, timing control logic, flows with conditional branches, system architecture topologies, etc.

For common field semantics see `references/schema.md`, and for general layout principles see `references/layout.md`. This file describes only the selection boundaries and patterns for the flowchart scene.

> [!IMPORTANT]
> **Flowcharts MUST use the DSL path and no longer use Mermaid!**
> For complex branches, decisions, loops and level-skipping relationships, prefer computing the topology with `layout: "dagre"`. For a tidy single-line pipeline where strong card alignment matters more than automatic topology, a Flex + top-level `connector` combination may also be used.

## Aesthetic specification

- **Drop bare nodes and favor cards throughout**: do not use a single plain-text `rect` for a core business node. **Prefer Flex composite cards** (e.g. stack an [Emoji title item] and a [supplementary description item] inside a `vertical` frame) so that node information is structured and clearly layered.
- **Semantic color arrangement**: assigning node background colors at random is strictly forbidden. Map them by state meaning: light blue/light purple for normal flow, warning yellow for core risk control/checks, life green for successful passes, danger red for failure cut-offs. Borders may be a deeper shade of the same family to set off the card edges.
- **Unified decision logic**: conditional branches MUST use `diamond` nodes, and it is **strictly forbidden to omit** the third label argument in the `layoutOptions.edges` edge definitions ("Yes/No" or "Pass/Reject" must be written clearly).
- **Varied shapes**: combine different shapes appropriately to express meaning —— `ellipse` for external entities/start and end points, `diamond` for decision routing, `rect` for business processing nodes, `cylinder` for persistent storage.

## Layout selection

| Pattern             | When to use                                       | Core configuration                                                                                                 |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Dagre for the main body** | Standard flowcharts with decisions, branches, loops, backtracking or level skipping | Set `layout: "dagre"` on the main frame and configure `rankdir: "TB"` or `rankdir: "LR"` as needed.                          |
| **Local composite node** | A step in the flow is itself a small UI assembly         | The outside stays `dagre`; inside the composite step switch to `layout: "vertical"` / `"horizontal"`. Such a node is an **opaque node**, and outer connectors can attach only to its outer shell. |
| **Transparent subgraph**     | Grouping by business area is needed and connectors cross area boundaries           | Declare `layout: "dagre"` + `layoutOptions: { isCluster: true }` on the sub-container to make it a transparent subgraph. Internal nodes take part directly in the outer topology computation. |
| **Tidy pipeline**   | Basically a single line A → B → C → D with very high card alignment requirements   | Lay out the main body with Flex and use top-level `connector` for connectors. Do not force Dagre just to be "automatic".                                  |

## Core properties

- **`rankdir`**: `TB` (top to bottom) or `LR` (left to right). **Preferring `LR` is strongly recommended**, to make full use of the horizontal space of wide screens.
- **`edges`**: declare in `layoutOptions.edges` of the root Dagre as `[fromId, toId, "label"]`. **Reverse connections are supported** for closed loops. Write all edges in the **outermost root Dagre**, not inside a cluster.
- **`ranksep` and edge text**: if edges carry explanatory text, you **MUST increase the spacing according to the character count**: `ranksep = max(60, character count × 16)`.
- **Adaptive size**: a dagre container **MUST** set `width: "fit-content"` and `height: "fit-content"`.
- **`clusterTitle`**: a transparent subgraph can declare a floating title with `clusterTitle` (snaps to the top-left automatically, bold 14px), with `clusterTitleColor` to set the title color.

## Two nesting modes

### Opaque node (Opaque Node)
A sub-container inside Dagre is, to the outer Dagre, an atomic node with a definite width and height unless it declares `isCluster: true`. Outer connectors cannot address its internal child nodes. Suited to encapsulating complex composite cards (such as business modules with icons, version numbers and multi-line descriptions).

### Transparent subgraph (Compound Cluster)
When a sub-container declares both `layout: "dagre"` and `layoutOptions: { isCluster: true }`, it becomes a compound subgraph of the outer Dagre. Its internal child nodes take part directly in the outer topology computation, and connectors can cross the subgraph boundary. Suited to delimiting boundary containers such as network zones, functional layers and namespaces. Pairing it with a `borderDash: "dashed"` dashed border + a pale background color is recommended.

## Skeleton example (recommended model)

The following is a complete example of a hybrid architecture topology. It shows the standard way to write both **transparent subgraphs** (Kubernetes Zone, connectors can penetrate) and **opaque composite nodes** (DB cluster, AI engine, connectors can attach only to the shell), along with several shapes (ellipse / diamond / rect / cylinder) and a semantic color specification.

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "root",
      "x": 20, "y": 20,
      "layout": "dagre",
      "width": "fit-content", "height": "fit-content",
      "padding": 60,
      "fillColor": "#F8FAFC",
      "borderColor": "#CBD5E1",
      "borderWidth": 1,
      "borderRadius": 16,
      "layoutOptions": {
        "rankdir": "LR",
        "nodesep": 60,
        "ranksep": 120,
        "edges": [
          ["user", "k8s_ingress", "HTTPS request"],
          ["k8s_ingress", "web_pod", "Route UI"],
          ["k8s_ingress", "api_pod", "Route API"],
          ["web_pod", "api_pod", "Internal REST"],
          ["api_pod", "db_cluster", "SQL Query"],
          ["api_pod", "ai_service", "gRPC Stream"]
        ]
      },
      "children": [
        {
          "type": "ellipse", "id": "user", "text": "Global Users",
          "width": 110, "height": 60,
          "fillColor": "#E2E8F0", "borderColor": "#64748B", "borderWidth": 1,
          "fontSize": 14, "textColor": "#334155"
        },
        {
          "type": "frame", "id": "zone_k8s",
          "layout": "dagre",
          "layoutOptions": {
            "isCluster": true,
            "clusterTitle": "☸️ Kubernetes Zone (isCluster)",
            "clusterTitleColor": "#2563EB"
          },
          "fillColor": "#EFF6FF", "borderColor": "#60A5FA",
          "borderWidth": 2, "borderDash": "dashed", "borderRadius": 24,
          "children": [
            {
              "type": "diamond", "id": "k8s_ingress", "text": "Nginx Ingress",
              "width": 130, "height": 70,
              "fillColor": "#DBEAFE", "borderColor": "#3B82F6", "borderWidth": 2,
              "textColor": "#1E40AF"
            },
            {
              "type": "rect", "id": "web_pod", "text": "Next.js SSR Pod",
              "width": 140, "height": 48,
              "fillColor": "#BFDBFE", "borderColor": "#2563EB", "borderWidth": 2,
              "borderRadius": 8, "textColor": "#1E3A8A"
            },
            {
              "type": "rect", "id": "api_pod", "text": "Go Lang API Pod",
              "width": 140, "height": 48,
              "fillColor": "#BFDBFE", "borderColor": "#2563EB", "borderWidth": 2,
              "borderRadius": 8, "textColor": "#1E3A8A"
            }
          ]
        },
        {
          "type": "frame", "id": "db_cluster",
          "layout": "vertical", "gap": 16, "padding": [20, 24],
          "alignItems": "center",
          "fillColor": "#F0FDF4", "borderColor": "#22C55E",
          "borderWidth": 2, "borderRadius": 16,
          "children": [
            {
              "type": "text", "id": "db_title",
              "text": "🗄️ Highly Available DB (opaque)", "fontSize": 14, "textColor": "#14532D"
            },
            {
              "type": "frame", "id": "db_row", "layout": "horizontal", "gap": 20,
              "children": [
                {
                  "type": "cylinder", "id": "db_master", "text": "Master",
                  "width": 80, "height": 50,
                  "fillColor": "#DCFCE7", "borderColor": "#16A34A", "borderWidth": 1,
                  "textColor": "#166534"
                },
                {
                  "type": "cylinder", "id": "db_replica", "text": "Replica",
                  "width": 80, "height": 50,
                  "fillColor": "#DCFCE7", "borderColor": "#16A34A", "borderWidth": 1,
                  "textColor": "#166534"
                }
              ]
            }
          ]
        },
        {
          "type": "frame", "id": "ai_service",
          "layout": "vertical", "gap": 10, "padding": [16, 20],
          "alignItems": "center",
          "fillColor": "#FAF5FF", "borderColor": "#A855F7",
          "borderWidth": 2, "borderRadius": 12,
          "children": [
            {
              "type": "text", "id": "ai_title",
              "text": "🧠 Multi-Modal Engine (opaque)", "fontSize": 14, "textColor": "#6B21A8"
            },
            {
              "type": "rect", "id": "ai_version",
              "text": "v4.2.1-beta", "width": 90, "height": 22,
              "fillColor": "#E9D5FF", "borderColor": "#C084FC", "borderWidth": 1,
              "borderRadius": 4, "fontSize": 11, "textColor": "#581C87"
            },
            {
              "type": "text", "id": "ai_desc",
              "text": "Includes Vector Store\n& Transformer Blocks",
              "fontSize": 12, "textColor": "#7E22CE", "textAlign": "center"
            }
          ]
        }
      ]
    }
  ]
}
```

**Model key points**:
- `zone_k8s` is a **transparent subgraph** (`isCluster: true` + `clusterTitle`); external connectors cross the dashed boundary and reach `k8s_ingress`, `web_pod` and `api_pod` directly.
- `db_cluster` and `ai_service` are **opaque nodes** (`layout: "vertical"`) that combine multiple lines of structured information internally with Flex; to the outer Dagre they are atoms of fixed width and height. Connectors can attach only to the shell ID.
- All `edges` are written together in the `layoutOptions` of the outermost root Dagre.
- This model uses four shapes: `ellipse` (external entity), `diamond` (routing decision), `rect` (business node) and `cylinder` (database storage).

## Avoiding pitfalls and common errors

- **Misusing Mermaid**: unless the user supplied concrete `mermaid` syntax code, **force the Dagre pattern of the DSL framework**, even if the description clearly says "flowchart".
- **Drawing connectors twice**: all child node relationships in `dagre` are defined through `edges`, and the engine generates the connectors automatically. **Never connect them again with a `connector` node in the outer layer**.
- **Penetrating a black box**: an ordinary sub-container is an opaque node, and external connectors cannot address its internal child nodes directly (the engine automatically redirects to the outer shell). To penetrate it, you must declare `layout: "dagre"` and `layoutOptions: { isCluster: true }`.
- **Missing `id`**: every identifier that appears in `edges` must have a node with the same `id` in `children`, and the spelling must match exactly.
- **Width disaster**: child boxes inside a Dagre container must not use `fill-container`, because the dagre parent container is itself stretched by its content.
