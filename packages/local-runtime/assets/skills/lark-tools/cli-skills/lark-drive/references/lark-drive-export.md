
# drive +export

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Exports `doc` / `docx` / `sheet` / `bitable` to a local file. This shortcut has built-in limited polling:

- If the export task completes within the polling window, it downloads directly to the local directory
- If it is still not complete when polling ends, it returns `ticket`, `ready=false`, `timed_out=true` and `next_command`
- To keep querying the result afterwards, use `drive +task_result --scenario export`
- After obtaining the `file_token`, use `drive +export-download`

## Commands

```bash
# Export a new-version document as pdf. Saved to the current directory by default
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf

# Export an old-version document as docx
lark-cli drive +export \
  --token "<DOC_TOKEN>" \
  --doc-type doc \
  --file-extension docx

# Export docx as markdown
# Note: markdown supports only docx, and internally uses /open-apis/docs/v1/content
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension markdown

# Export a spreadsheet as xlsx
lark-cli drive +export \
  --token "<SHEET_TOKEN>" \
  --doc-type sheet \
  --file-extension xlsx \
  --output-dir ./exports

# When exporting a spreadsheet or Base as csv, you MUST pass sub_id
lark-cli drive +export \
  --token "<SHEET_OR_BITABLE_TOKEN>" \
  --doc-type "<sheet|bitable>" \
  --file-extension csv \
  --sub-id "<SUB_ID>" \
  --output-dir ./exports

# Allow overwriting an existing file
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf \
  --overwrite
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--token` | Yes | Source document token |
| `--doc-type` | Yes | Source document type: `doc` / `docx` / `sheet` / `bitable` |
| `--file-extension` | Yes | Export format: `docx` / `pdf` / `xlsx` / `csv` / `markdown` |
| `--sub-id` | Conditionally required | Required when exporting `sheet` / `bitable` as `csv` |
| `--output-dir` | No | Local output directory. Defaults to the current directory |
| `--overwrite` | No | Overwrite an existing file |

## Core constraints

- `markdown` supports only `docx`
- When exporting `sheet` / `bitable` as `csv`, you MUST add `--sub-id`
- The limited polling inside the shortcut is fixed: at most 10 times at 5-second intervals
- A polling timeout is not a failure. It returns `ticket`, `timed_out=true` and `next_command` so that you can keep querying later

## Recommended way to resume

```bash
# Step 1: try exporting directly first
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf

# If ready=false / timed_out=true is returned, keep querying
lark-cli drive +task_result \
  --scenario export \
  --ticket "<TICKET>" \
  --file-token "<DOCX_TOKEN>"

# Download after obtaining the file_token
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --output-dir ./exports
```

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
