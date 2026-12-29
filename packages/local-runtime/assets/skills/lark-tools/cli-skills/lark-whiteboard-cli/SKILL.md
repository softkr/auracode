---
name: lark-whiteboard-cli
description: >
  Use this skill when the user asks for, or uses, a Lark whiteboard to draw architecture diagrams, flowcharts, mind maps, sequence diagrams or other visualization charts, as the guide for designing chart layouts with whiteboard-cli
compatibility: Requires Node.js 18+
metadata:
  requires:
    bins: ["lark-cli"]
---

> [!NOTE]
> **Environment dependencies**: drawing on a whiteboard requires `@larksuite/whiteboard-cli` (the whiteboard Node.js CLI tool) and `lark-cli` (the LarkSuite CLI tool).
> If execution fails, install manually and then retry: `npm install -g @larksuite/whiteboard-cli@^0.2.0`

> [!IMPORTANT]
> Before installing new dependencies with `npm install`, you MUST obtain consent from the user!


## Workflow

> **This is a whiteboard, not a web page.** A whiteboard is an infinite canvas where elements are placed freely; flex layout is an optional enhancement.

```
Step 1: Routing & reading knowledge
  - Determine the rendering path (see the routing table): Mermaid or DSL?
  - Read the corresponding scene guide — understand the structural features and layout strategy
  - Decide the layout strategy (see the quick judgment below) and the construction method
  - Read the references/ core modules — syntax, layout, color, typography, connectors

Step 2: Generate the complete DSL (including colors)
  - Plan the amount of information and grouping according to content.md
  - Choose the layout pattern and spacing according to layout.md
  - Using icons is recommended to make charts more intuitive. Run `npx -y @larksuite/whiteboard-cli@^0.2.0 --icons` to view the available icons and pick suitable ones. Do not overuse them or put icons on every chart; decide whether to use icons based on the chart type and content
  - Apply colors according to style.md (use the default classic palette if the user does not specify one)
  - Output the complete JSON following the schema.md syntax
  - For connectors see connectors.md, for typography see typography.md

  Note: some shapes (fishbone/flywheel/bar/line, etc.) require writing a .js script from the script template in the scene guide to generate the JSON:
    1. Create the artifact directory ./diagrams/YYYY-MM-DDTHHMMSS/
    2. Save the script as diagram.gen.js and run node diagram.gen.js to produce diagram.json
    3. Proceed to Step 3 with the produced diagram.json

Step 3: Render & review → deliver
  - Self-check before rendering (see the checklist below)
  - Render the PNG and check:
    · Is the information complete? Is the layout reasonable? Are the colors harmonious?
    · Is no text truncated? Do no connectors cross?
  - Problems found → fix according to the symptom table → render again (at most 2 rounds)
  - Serious problems remain after 2 rounds → consider falling back to the Mermaid path
  - No problems → deliver:
    · The user asks to upload to Lark → see the instructions in the "Upload to a Lark whiteboard" section below
    · The user did not specify → show the PNG image to the user
```

**Quick layout strategy judgment** (see `references/layout.md` for details):

Decide the **main layout** first, then the sub-layouts: prefer Flex for **structured information**, prefer Dagre for **relationship flows**, and use absolute layout for **flexible positioning**.

For the specific boundaries of Dagre / Flex, dangerous patterns and mixed layout principles, `references/layout.md` is authoritative; scene files describe only scene-specific differences and do not redefine the general layout rules.

> **The construction method is a hard constraint**: when a scene guide requires "script generation", you MUST first write the script (.js) and run it with `node` to produce the JSON file. Coordinates for absolute-positioning scenes (fishbone, flywheel, bar, line charts, etc.) require mathematical calculation, and writing the JSON by hand very easily causes overlapping nodes or connectors passing through shapes.
---

## Choosing the rendering path (DSL or Mermaid)

| Chart type     | Path        | Reason                |
| ------------ | ----------- | ------------------- |
| Mind map     | **Mermaid** | Automatic radial layout    |
| Sequence diagram       | **Mermaid** | Participants+messages arranged automatically |
| Class diagram         | **Mermaid** | Automatic layout of class relationships      |
| Pie chart         | **Mermaid** | Natively supported by Mermaid    |
| All other types | **DSL**     | Precise control of style and layout  |

**Routing rules**:
1. **Automatic Mermaid**: mind maps, sequence diagrams, class diagrams, pie charts → use Mermaid by default
2. **Explicit Mermaid**: the user input contains Mermaid syntax → use Mermaid
3. **DSL path**: all other types → read the core modules first, then the corresponding scene guide

**Mermaid path**: write a `.mmd` file following `scenes/mermaid.md` and skip the DSL modules.
**DSL path**: execute the 3 Workflow steps.

---

## Module index

### Core references (required reading for the DSL path)

| Module     | File                       | Description                            |
| -------- | -------------------------- | ------------------------------- |
| DSL syntax | `references/schema.md`     | Node types, properties, size values          |
| Content planning | `references/content.md`    | Information extraction, density decisions, connector pre-assessment    |
| Layout system | `references/layout.md`     | Grid methodology, Flex mapping, spacing rules |
| Typography rules | `references/typography.md` | Font size hierarchy, alignment, line spacing            |
| Connector system | `references/connectors.md` | Topology planning, anchor selection              |
| Color system | `references/style.md`      | Multiple palettes, visual hierarchy                |


### Scene guides (read one, chosen by type)

| Chart type    | File                     | Applicable scenes                               |
| ----------- | ------------------------ | -------------------------------------- |
| Architecture diagram      | `scenes/architecture.md` | Layered architecture, microservice architecture                   |
| Organization chart  | `scenes/organization.md` | Company organization, tree hierarchy                     |
| Swimlane diagram      | `scenes/swimlane.md`     | Cross-role processes, cross-system interaction processes, end-to-end flows |
| Comparison chart      | `scenes/comparison.md`   | Option comparison, feature matrix                     |
| Fishbone diagram      | `scenes/fishbone.md`     | Cause-and-effect analysis, root cause analysis                     |
| Column chart      | `scenes/bar-chart.md`    | Column charts, horizontal bar charts                         |
| Line chart      | `scenes/line-chart.md`   | Line charts, trend charts                         |
| Tree chart      | `scenes/treemap.md`      | Treemaps, hierarchical proportions                     |
| Funnel chart      | `scenes/funnel.md`       | Conversion funnels, sales funnels                     |
| Pyramid diagram    | `scenes/pyramid.md`      | Hierarchical structures, hierarchy of needs                     |
| Cycle/flywheel diagram | `scenes/flywheel.md`     | Growth flywheels, closed-loop flows                     |
| Milestone      | `scenes/milestone.md`    | Timelines, version evolution                       |
| Flowchart      | `scenes/flowchart.md`    | Business flows, state machines, flows with conditional branches       |
| Mermaid     | `scenes/mermaid.md`      | Mind maps, sequence diagrams, class diagrams, pie charts           |

---

## File artifact rules

For each drawing, create a subdirectory under `./diagrams/` named after the current time (format `YYYY-MM-DDTHHMMSS`); the file names inside the directory are fixed. If the user specified a save path, follow what the user specified.

```
./diagrams/
  2026-03-27T143000/      ← Created automatically from the time, no need to name it
    diagram.json          ← DSL (CLI input)
    diagram.gen.js        ← Coordinate calculation script (script construction method only)
    diagram.png           ← Final image
    diagram.mmd           ← Mermaid source (Mermaid path only)
```

## CLI commands

**View available icons**:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --icons
```

**Render**:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/2026-03-27T143000/diagram.json -o ./diagrams/2026-03-27T143000/diagram.png    # DSL
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/2026-03-27T143000/diagram.mmd -o ./diagrams/2026-03-27T143000/diagram.png     # Mermaid
```

**Upload to a Lark whiteboard**:

> Uploading requires Lark authentication. If you hit an authentication or permission error, read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md) to learn how to handle login and permissions.

**Step 1: Get the whiteboard Token**

| What the user gave                       | How to get the Token                                                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whiteboard Token (`XXX`)                | Use it directly                                                                                                                                                       |
| Document URL or doc_id, the document already has a whiteboard | `lark-cli docs +fetch --doc <URL> --as user`, extract the token from the returned `<whiteboard token=”XXX”/>`                                                                |
| Document URL or doc_id, a new whiteboard is needed   | `lark-cli docs +update --doc <doc_id> --mode append --markdown '<whiteboard type=”blank”></whiteboard>' --as user`, get the token from `data.board_tokens[0]` in the response |

For other operations such as creating and reading Lark documents, see the lark-doc skill [`../lark-doc/SKILL.md`](../lark-doc/SKILL.md).

**Step 2: Upload**

> [!CAUTION]
> **MANDATORY PRE-FLIGHT CHECK (mandatory blocking check before upload)**
> When you are about to write content to an **already existing whiteboard Token**, running the upload command directly is **absolutely forbidden**! You MUST strictly follow these two steps:
> **Force a Dry Run (state probe)**
> You MUST first add the `--overwrite --dry-run` flags to the command to probe the current state of the whiteboard. Example command:
> ```bash
> npx -y @larksuite/whiteboard-cli@^0.2.0 --to openapi -i <input file> --format json | lark-cli whiteboard +update --whiteboard-token <Token> --source - --overwrite --dry-run --as user
> ```
>
> **Interpret the result and block**
> - Read the Dry Run output log carefully.
> - **If the log contains `XX whiteboard nodes will be deleted`**: the whiteboard is **not empty**, and the current operation would overwrite and destroy the existing chart of the user!
> - **You MUST stop the operation immediately** and confirm with the user via the `AskUserQuestion` tool (or a direct reply): "The target whiteboard is not empty. Continuing the update will erase the existing XX nodes. Do you confirm overwriting?"
> - Only after the user has explicitly authorized "agree to overwrite" may you remove `--dry-run` and actually run the upload.
> - The user may ask you to update the whiteboard content without overwriting. In that case, remove the `--overwrite` and `--dry-run` flags and upload.

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --to openapi -i <input file> --format json | lark-cli whiteboard +update --whiteboard-token <whiteboardToken> --source - --yes --as user
```
> A whiteboard cannot be modified once uploaded. To upload with the app identity, replace `--as user` with `--as bot`.
> If the whiteboard is not empty, first add `--overwrite --dry-run` to check the number of nodes to be deleted, and after user confirmation remove `--dry-run` and execute.

You can also output the layout in the native OpenAPI json format and then import it into a Lark whiteboard with lark-cli. For other ways to operate whiteboards with lark-cli, see [../lark-whiteboard/SKILL.md](../lark-whiteboard/SKILL.md)

**Symptom→fix table** (consult when the visual review finds a problem):

| Problem seen         | What to change                              |
| ------------------ | ----------------------------------- |
| Text is truncated         | Change height to fit-content             |
| Text overflows the right side of the container   | Increase width or shorten the text              |
| Nodes overlap or stick together       | Increase gap                            |
| Nodes are crammed together       | Increase padding and gap                 |
| Connectors pass through nodes      | Adjust fromAnchor/toAnchor or increase spacing |
| Large blank areas         | Reduce the outer frame width                 |
| Text and background colors are too similar | Adjust fillColor or textColor         |
| The overall layout leans left/right  | Adjust the x coordinates of the absolute positioning to center the content     |

---

## Self-check before rendering

After generating the DSL and before rendering, check quickly:

- [ ] Are different colors used for different groups? Are node styles within the same group fully consistent?
- [ ] Light background outside and white nodes inside? (heavy outside, light inside)
- [ ] Do all nodes have a border (borderWidth=2)? Is the text clearly readable on the background?
- [ ] Are connectors gray (#BBBFC4) rather than colored?
- [ ] Is the layout property written on every frame? Are gap and padding both set explicitly?
- [ ] Is height fit-content on nodes containing text? Are connectors in the top-level nodes array?

---

## Key constraints quick reference

> These are the most frequently broken rules; follow them even if you do not read the submodule files.

1. **The height of a node with text MUST be `'fit-content'`** — a hard-coded number truncates the text
2. **`fill-container` takes effect only inside a flex parent container** — under `layout: 'none'` the width degrades to 0
3. **A `layout: 'none'` container MUST have a fixed width and height** — do not write it as `fit-content`
4. **A connector MUST be placed in the top-level nodes array** — it cannot be nested inside frame children
5. **Layer order** — array order = drawing order. Elements defined later sit on higher layers and cover those defined earlier. Always put overlapping/floating/annotation elements at the end of the array.
6. **x/y inside a flex container are completely ignored** — when free positioning is needed, use `layout: 'none'` or put the element in the top-level nodes
7. **A Dagre sub-container is an opaque node by default** — outer connectors cannot address its internal child nodes (the engine automatically redirects to the outer shell). To penetrate it, declare `layout: "dagre"` + `layoutOptions: { isCluster: true }`

❌ Fatal error: setting x/y inside a flex container; the coordinates do not take effect and the nodes are arranged in order
```json
{ "type": "frame", "layout": "vertical", "children": [
  { "type": "rect", "x": 100, "y": 0, "text": "Seoul" },
  { "type": "rect", "x": 540, "y": 0, "text": "Busan" }
]}
```
✅ Correct: use `layout: "none"` or put them in the top-level nodes and position with x/y.

❌ Fatal error: writing `width: "fit-content", height: "fit-content"` on the `layout: "none"` container itself and then placing absolute-coordinate nodes inside

✅ Correct: give the absolute-positioning container a fixed width and height first, then place the child nodes inside with x/y.
