# Mermaid chart path

This scene is mutually exclusive with the DSL path.

| | DSL path | Mermaid path |
|---|---|---|
| Intermediate format | JSON (WBDocument) | Mermaid text (.mmd file) |
| Layout control | Precise control (x/y coordinates, Flex) | Automatic layout by parser-kit |
| Visual customization | Fully controllable (color, font size, rounded corners, etc.) | Limited (Mermaid syntax) |
| Referenced modules | references/ + the matching scene | This file only |

## When to apply

Use when any one of the following holds:
- The user explicitly asks to "use Mermaid" or "output Mermaid"
- The user pastes Mermaid syntax text directly
- The chart type is a mind map, sequence diagram, class diagram, or pie chart (automatic routing)

## CLI usage

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/{name}.mmd -o ./diagrams/{name}.png
```

## Mind map (Mindmap)

```mermaid
mindmap
  root((Topic))
    Branch A
      Subitem A1
      Subitem A2
    Branch B
      Subitem B1
    Branch C
```

## Sequence Diagram

```mermaid
sequenceDiagram
    participant A as Browser
    participant B as Server
    participant C as Database
    A->>B: Request data
    B->>C: Query
    C-->>B: Return results
    B-->>A: Data response
```

Message types:
- `->>` solid arrow (synchronous request)
- `-->>` dashed arrow (response/asynchronous)
- `-x` arrow with an x (failure)

## Class Diagram

```mermaid
classDiagram
    class Animal {
        +String name
        +int age
        +makeSound()
    }
    class Dog {
        +fetch()
    }
    Animal <|-- Dog
```

## Pie Chart

```mermaid
pie title Distribution
    "Category A" : 40
    "Category B" : 30
    "Category C" : 20
    "Category D" : 10
```

## Flowchart

> [!WARNING]
> **The Mermaid path is not recommended for flowcharts!**
> Flowcharts with complex branches, composite nodes, or high-fidelity card styles should prefer the **DSL path** (see `scenes/flowchart.md`). Use this path only when the user has explicitly given Mermaid code, or the scene itself is a very simple text flow.

Applies to: very simple business decision flows with text nodes.

```mermaid
flowchart TD
    A([Start]) --> B{Check condition}
    B -->|Yes| C[Processing step]
    B -->|No| D[Another step]
    C --> E([End])
    D --> E
```

### Constraints and conventions

- **Node text ≤ 8 characters** (abbreviate if longer, and explain with a legend if needed)
- Put only condition keywords in decision nodes (diamonds), no long descriptions
- Number of steps ≤ 12 (beyond that, merge steps or split into subflows)
- Follow standard flowchart symbols: stadium or circle for start/end `A([Start])`, diamond for decisions `B{Decision}`, rectangle for steps `C[Step]`

### Syntax reference

Direction: `TD` (top→bottom), `LR` (left→right), `BT` (bottom→top), `RL` (right→left)

Node shapes: `A[Rectangle]`, `A(Rounded)`, `A{Diamond}`, `A((Circle))`, `A([Stadium])`, `A[[Subroutine]]`

Links: `-->` (solid), `-.->` (dotted), `==>` (thick), `-->|label|` (with label)

## State Diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Processing : Request received
    Processing --> Success : Processing succeeded
    Processing --> Failed : Processing failed
    Success --> [*]
    Failed --> Idle : Retry
```

## Other supported chart types

- **Gantt chart**: `gantt`
- **ER diagram**: `erDiagram`
- **Git branch graph**: `gitGraph`

## Notes

- Output pure Mermaid text, not JSON, and do not mix it with the DSL
- Wrap node text containing special characters in double quotes: `A["Text with (parentheses)"]`
- Use `subgraph` for logical grouping
- Mermaid flowchart styling is basic, and complex layouts cannot be nested inside nodes. Prefer the DSL for complex flows (see `scenes/flowchart.md`); use Mermaid only for very simple text flows or when the user explicitly gives Mermaid code.
