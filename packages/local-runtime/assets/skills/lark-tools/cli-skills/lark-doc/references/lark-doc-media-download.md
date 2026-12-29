
# docs +media-download (download document assets/whiteboard thumbnails)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Download image/file assets (`file_token`) in a document or download a whiteboard thumbnail (`whiteboard_id`). If `--output` has no extension, one is added automatically based on the `Content-Type` of the response.

## Selection rules

- When the user explicitly says "download the asset", use `docs +media-download`
- When the user only wants to view or preview an image or file asset, prefer [`docs +media-preview`](lark-doc-media-preview.md)
- If the target is clearly a whiteboard / whiteboard thumbnail, keep using `docs +media-download --type whiteboard`. `+media-preview` does not support whiteboards

## Commands

```bash
# Download an image/file asset (default type=media)
lark-cli docs +media-download --token "Z1Fjxxxxxxxx" --output ./asset

# Specify the output file name (if you give an extension, none is added automatically)
lark-cli docs +media-download --token "Z1Fjxxxxxxxx" --output ./asset.png

# Download a whiteboard thumbnail (whiteboard token)
lark-cli docs +media-download --type whiteboard --token "wbcnxxxxxxxx" --output ./whiteboard
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--token <token>` | Yes | Resource token: `file_token` for assets, `whiteboard_id` for whiteboards |
| `--output <path>` | Yes | Local save path. An extension is added automatically if missing |
| `--type <type>` | No | `media` (default) or `whiteboard` |

## Where to get the token

- When extracting it from document content: the Markdown returned by `lark-doc-fetch` may contain the following.
  - Images: `<image token="..." .../>`
  - Files: `<file token="..." name="..."/>`
  - Whiteboards: `<whiteboard token="..."/>`

## Troubleshooting

- If the returned error information contains `HTTP 403` and the target is an image/file asset, try calling [`docs +media-preview`](lark-doc-media-preview.md) to check whether the content can be previewed first

## See also

- [lark-doc-fetch](lark-doc-fetch.md) — fetch document content (for extracting tokens)
- [lark-doc-media-preview](lark-doc-media-preview.md) — preview assets
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
