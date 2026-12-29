---
name: lark-whiteboard
version: 1.0.0
description: >
  Lark whiteboard: query and edit whiteboards inside Lark cloud documents. Supports exporting a whiteboard as a preview image, exporting the raw node structure, and updating whiteboard content with PlantUML/Mermaid code or the native OpenAPI format.
  Use this skill when the user needs to view whiteboard content, export a whiteboard image, or edit a whiteboard, or needs to visually express structured information such as architecture, flows, organizational relationships, timelines, causality, or comparisons, whether or not "whiteboard" is mentioned.
metadata:
  requires:
    bins: [ "lark-cli" ]
  cliHelp: "lark-cli whiteboard --help"
---

# whiteboard (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Core concepts

### Whiteboard Token

A whiteboard token is the unique identifier of a whiteboard. Lark whiteboards are embedded in cloud documents; the token can be obtained from the `docs +fetch` result of the cloud document (the `<whiteboard token="xxx"/>`
tag), or from the `data.board_tokens` field after creating a new whiteboard with `docs +update`.

## Quick decisions

When a chart needs to be inserted:

1. Can a Lark whiteboard be used?
    - Yes → the whiteboard path (recommended! editable and collaborative)
    - No → the image path

| User need                             | Recommended Shortcut                                                                                                                                            |
|----------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| "Show the content of this whiteboard"                      | [`+query --output_as image`](references/lark-whiteboard-query.md)                                                                                      |
| "Export the whiteboard as an image"                        | [`+query --output_as image`](references/lark-whiteboard-query.md)                                                                                      |
| "Get the PlantUML/Mermaid code of the whiteboard"      | [`+query --output_as code`](references/lark-whiteboard-query.md)                                                                                       |
| "Check whether the whiteboard is made of PlantUML/Mermaid code blocks" | [`+query --output_as code`](references/lark-whiteboard-query.md)                                                                                       |
| "Change the color or text of a specific whiteboard node"                 | [`+query --output_as raw`](references/lark-whiteboard-query.md) then [`+update`](references/lark-whiteboard-update.md)                                    |
| "Draw a whiteboard with PlantUML"                | [`+update --input_format plantuml`](references/lark-whiteboard-update.md)                                                                              |
| "Draw a whiteboard with Mermaid"                 | [`+update --input_format mermaid`](references/lark-whiteboard-update.md)                                                                               |
| "Draw a complex chart on the whiteboard"                      | [`+update --input_format raw`](references/lark-whiteboard-update.md), requires the whiteboard-cli tool, see [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) |

## Shortcuts

| Shortcut                                          | Description                                          |
|---------------------------------------------------|---------------------------------------------|
| [`+query`](references/lark-whiteboard-query.md)   | Query a whiteboard and export it as a preview image, code, or raw node structure                      |
| [`+update`](references/lark-whiteboard-update.md) | Update whiteboard content; supports PlantUML, Mermaid, or native OpenAPI format input |

## Workflow

### Scene 1: Create a whiteboard

1. Determine the Token of the whiteboard to author (from the user request or the relevant document) and the content to author
2. Refer to [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) to generate the whiteboard content
3. Update the whiteboard content with the [`+update`](references/lark-whiteboard-update.md) shortcut

### Scene 2: Modify or improve a whiteboard

1. Determine the Token of the whiteboard to modify (from the user request or the relevant document)
2. Export the whiteboard code with the [`+query --output_as code`](references/lark-whiteboard-query.md) shortcut and check whether the whiteboard was drawn with Mermaid or
   PlantUML
    1. If +query --output_as code returned a Mermaid / PlantUML code block, improve and modify it based on this code
    2. If no code block was returned, use [`+query --output_as image`](references/lark-whiteboard-query.md)
       to get a whiteboard preview image, and redraw and improve it based on the image content, referring to [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)
    3. If the user only needs to make a simple change to the text content/color of a node, you can use the [
       `+query --output_as raw`](references/lark-whiteboard-query.md) shortcut to export the native OpenAPI format of the whiteboard and modify it on that basis.
    4. If the user has explicit requirements, the user requirements take priority.
3. Create new whiteboard content with the [`+update`](references/lark-whiteboard-update.md) shortcut. Depending on the user need, you may need to create a new whiteboard with [
   `docs +update`](../lark-doc/references/lark-doc-update.md), or use [
   `+update --overwrite`](references/lark-whiteboard-update.md) to update by overwriting the existing whiteboard.

## Using with lark-doc

### Scene 1: Get a whiteboard token from a document

1. Fetch the document content with [`+fetch`](../lark-doc/references/lark-doc-fetch.md) of `lark-doc`
2. Parse the `<whiteboard token="xxx"/>` tags in the returned markdown and record the whiteboard tokens
3. Read or operate on the whiteboard with `+query` or `+update` of this skill

### Scene 2: Create a new whiteboard and edit it (full procedure)

This is the most common use case, and **you must execute all of the steps below without omission**:

1. Create a blank whiteboard with [`+update`](../lark-doc/references/lark-doc-update.md) of `lark-doc`
    - Pass `<whiteboard type="blank"></whiteboard>` in the markdown
    - **Do not escape this XML tag**
    - If several whiteboards are needed, repeat the whiteboard tag several times

2. Get the token list of the newly created whiteboards from `data.board_tokens` in the response
    - Record the chart type and position that correspond to each token

3. Design appropriate content for each whiteboard according to the document topic
    - See "Common chart templates and reference guides" below and choose a suitable syntax
    - Generate the content with Mermaid (recommended), PlantUML, or [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)

4. **Update the whiteboards one by one**: edit the content of each whiteboard with the `+update` shortcut of this skill
    - Do not miss any whiteboard token
    - Make sure every whiteboard has actual content and is not blank

### Common chart templates and reference guides

| Chart type           | Recommended syntax               | Detailed reference guide                                                                                      |
|----------------|--------------------|---------------------------------------------------------------------------------------------|
| Architecture diagram            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| Flowchart            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/flowchart.md](../lark-whiteboard-cli/scenes/flowchart.md)       |
| Organization chart          | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/organization.md](../lark-whiteboard-cli/scenes/organization.md) |
| Milestone/timeline        | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/milestone.md](../lark-whiteboard-cli/scenes/milestone.md)       |
| Fishbone diagram            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/fishbone.md](../lark-whiteboard-cli/scenes/fishbone.md)         |
| Comparison chart            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/comparison.md](../lark-whiteboard-cli/scenes/comparison.md)     |
| Flywheel diagram            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/flywheel.md](../lark-whiteboard-cli/scenes/flywheel.md)         |
| Pyramid diagram           | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/pyramid.md](../lark-whiteboard-cli/scenes/pyramid.md)           |
| Mind map/pie chart/sequence diagram/class diagram | Mermaid            | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |
| Bar chart            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/bar-chart.md](../lark-whiteboard-cli/scenes/bar-chart.md)       |
| Line chart            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/line-chart.md](../lark-whiteboard-cli/scenes/line-chart.md)     |
| Treemap            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/treemap.md](../lark-whiteboard-cli/scenes/treemap.md)           |
| Funnel chart            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/funnel.md](../lark-whiteboard-cli/scenes/funnel.md)             |
| Swimlane diagram            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/swimlane.md](../lark-whiteboard-cli/scenes/swimlane.md)         |
