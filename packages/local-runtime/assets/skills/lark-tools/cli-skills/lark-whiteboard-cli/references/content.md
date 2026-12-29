# Content planning

Core principle: **match the amount of information to the level of detail the user asks for.** If the user says "draw a simple architecture diagram", draw a simple one; draw a complex one only when they say "draw a complete microservice architecture". Do not **over-expand** on your own initiative.

**When the user prompt is short or vague** (e.g. "draw a funnel chart", "draw an architecture diagram"), do not output only the literal content. Add reasonable content from that domain as appropriate

## Information amount reference

| User request | Reasonable amount of information |
|---------|------------|
| "Draw a simple XX architecture diagram" | 3 layers, 2-3 nodes per layer, no sidebar |
| "Draw an XX architecture diagram" (ordinary request) | 3-4 layers, 3-4 nodes per layer |
| "Draw a complete/detailed XX architecture diagram" | 4-5 layers, 4-6 nodes per layer, a sidebar may be added (at most 2-3 items in the sidebar)|
| Flowchart | 6-10 steps + 1-2 conditional branches |
| Comparison table | 4-6 dimensions, 1-2 lines of explanation per cell |
| Organization structure | 3-4 layers, 2-4 child nodes per parent node |

**Node text**: title + short description (e.g. "User service\nSign-up, sign-in and permissions"). Do not write long paragraphs. Descriptions are best kept within 12 characters.

## Grouping

2-5 nodes per group. Split into subgroups when there are more than 5.

## Connector pre-assessment

| Number of connectors | Strategy |
|--------|------|
| ≤8 | Draw them one by one |
| 9-15 | Representative connectors |
| >15 | Layer to layer, or fall back to simplification |

## Simplification triggers

Simplify only when the layout does not fit:

| Problem | How to simplify |
|------|---------|
| Node text does not fit | Shorten the description text |
| More than 5 nodes in one row | Split into two rows or merge similar ones |
| Connectors cross | Reduce the number of connectors |
