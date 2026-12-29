# whiteboard +query (query a whiteboard)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Queries whiteboard content; supports exporting as a preview image, extracting PlantUML/Mermaid code, or getting the Lark OpenAPI native whiteboard node format.

## Parameters

| Parameter                   | Required | Description                                                                     |
|----------------------|----|------------------------------------------------------------------------|
| `--whiteboard-token` | Yes  | Whiteboard token; read permission on the whiteboard is required                                                    |
| `--output_as`        | Yes  | Output format: `image` (preview image), `code` (PlantUML/Mermaid code), `raw` (OpenAPI native whiteboard node format) |
| `--output`           | No  | Output path. Required when `--output_as image`. Optional when `--output_as code/raw`; if not specified, prints directly to the terminal |
| `--overwrite`        | No  | Overwrite existing files, default false                                                     |

## Output format

- `image`: preview image
- `code`: PlantUML/Mermaid code. Code can be exported only when the whiteboard has exactly one PlantUML/Mermaid diagram; otherwise the return value reports that none exists / there are multiple nodes.
- `raw`: Lark OpenAPI native whiteboard node format. This json format is not suited to directly editing complex layouts or content, so use it only when you need fine changes such as simple text content/color. For more complex design/modification, referring to [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) is recommended.

## Examples

### Example 1: Export a whiteboard as a preview image

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as image \
  --output ./preview.png
```

### Example 2: Extract the code of a whiteboard and print it directly

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as code
```

### Example 3: Export the raw node structure of a whiteboard to a file

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as raw \
  --output ./nodes.json \
  --overwrite
```
