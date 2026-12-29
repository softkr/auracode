# whiteboard +update (update a whiteboard)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates whiteboard content; supports three input formats:

- `raw`: Lark OpenAPI native whiteboard node format; direct editing is not recommended.
- `plantuml`: PlantUML code
- `mermaid`: Mermaid code

Input content can be read from stdin through a pipe, or a file can be specified with `--source`.

## Parameters

| Parameter                   | Required | Description                                         |
|----------------------|----|--------------------------------------------|
| `--whiteboard-token` | Yes  | Whiteboard token; edit permission on the whiteboard is required                       |
| `--idempotent-token` | No  | Idempotency token that keeps the update operation idempotent, minimum length 10 characters              |
| `--overwrite`        | No  | Overwrite update: deletes all existing content before updating, default false                |
| `--source`           | Yes  | Whiteboard content to input; supports reading from a file with `@path` or from stdin with `-` |
| `--input_format`     | No  | Input format: `raw`, `plantuml`, `mermaid`, default `raw`  |

### Authoring in raw (OpenAPI native whiteboard node format)

**Do not author raw-format Lark OpenAPI native whiteboard node parameters by generating json syntax directly**

For charts such as mind maps, sequence diagrams, class diagrams, pie charts, and flowcharts, drawing with Mermaid/PlantUML syntax is recommended.

When you need to draw architecture diagrams, organization charts, swimlane diagrams, comparison charts, fishbone diagrams, bar charts, line charts, treemaps, funnel charts, pyramid diagrams, cycle/flywheel diagrams, milestones, or other fairly complex charts, referring to [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) and
authoring with the whiteboard-cli tool is recommended.

## Examples

### Example 1: Update a whiteboard with PlantUML code (read from stdin)

```bash
# Write PlantUML code
cat > diagram.puml << 'EOF'
@startuml
Alice -> Bob: Hello
Bob -> Alice: Hi
@enduml
EOF

# Pass to the command through a pipe
cat diagram.puml | lark-cli whiteboard +update \
  --whiteboard-token <whiteboardToken> \
  --input_format plantuml --source -\
  --overwrite --yes --as user
```

### Example 2: Update a whiteboard with Mermaid code (read from a file)

```bash
# Write Mermaid code
cat > diagram.mmd << 'EOF'
graph TD
    A[Start] --&gt; B{Decision}
    B --&gt;|Yes| C[Process]
    B --&gt;|No| D[End]
    C --&gt; D
EOF

# Read from the file and update
lark-cli whiteboard +update \
  --whiteboard-token <whiteboardToken> \
  --input_format mermaid \
  --source @./diagram.mmd \
  --overwrite --yes --as user
```

### Example 3: Update a whiteboard using the whiteboard DSL directly with whiteboard-cli

For detailed usage of the whiteboard-cli tool, see [../lark-whiteboard-cli/SKILL.md](../lark-whiteboard-cli/SKILL.md)

```bash
# Generate the OpenAPI format with whiteboard-cli and pass it through a pipe
npx -y @larksuite/whiteboard-cli@^0.1.0 --to openapi -i <whiteboard DSL> --format json | lark-cli whiteboard +update \
  --whiteboard-token <whiteboardToken> \
  --input_format raw --source -\
  --overwrite --yes --as user
```

### Example 4: Generate Raw-format Json from the whiteboard DSL with whiteboard-cli and update the whiteboard with it

For detailed usage of the whiteboard-cli tool, see [../lark-whiteboard-cli/SKILL.md](../lark-whiteboard-cli/SKILL.md)

```bash
# Generate the OpenAPI format with whiteboard-cli and pass it through a pipe
npx -y @larksuite/whiteboard-cli@^0.1.0 --to openapi -i <whiteboard DSL> -o ./temp.json

lark-cli whiteboard +update \
  --whiteboard-token <whiteboardToken> \
  --input_format raw \
  --source @./temp.json \
  --overwrite --yes --as user
```
