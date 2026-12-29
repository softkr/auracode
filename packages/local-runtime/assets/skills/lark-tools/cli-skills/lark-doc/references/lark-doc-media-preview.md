
# docs +media-preview (preview document assets)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Use this first to view or preview image or file assets (`file_token`) in a document. The command saves the asset to a local path so that you can open it later and check the content.

## Selection rules

- When the user says "show me the asset / image / attachment" or "preview it", prefer `docs +media-preview`
- When the user explicitly says "download", use [`docs +media-download`](lark-doc-media-download.md)
- If the target is clearly a whiteboard / whiteboard thumbnail, do not use `+media-preview`; use `docs +media-download --type whiteboard`

## Commands

```bash
# Preview an image/file asset
lark-cli docs +media-preview --token "Z1Fjxxxxxxxx" --output ./asset

# Specify the output file name (if you give an extension, none is added automatically)
lark-cli docs +media-preview --token "Z1Fjxxxxxxxx" --output ./asset.png
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--token <token>` | Yes | Asset token, i.e. `file_token` |
| `--output <path>` | Yes | Local save path. An extension is added automatically if missing |

## Where to get the token

- When extracting it from document content: the Markdown returned by `lark-doc-fetch` may contain the following.
  - Images: `<image token="..." .../>`
  - Files: `<file token="..." name="..."/>`

## See also

- [lark-doc-fetch](lark-doc-fetch.md) — fetch document content (for extracting tokens)
- [lark-doc-media-download](lark-doc-media-download.md) — explicitly download assets or download whiteboard thumbnails
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
