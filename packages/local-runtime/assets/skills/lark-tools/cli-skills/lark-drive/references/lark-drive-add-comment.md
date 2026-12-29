
# drive +add-comment

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Adds a comment to a document. Internally it uses the `/open-apis/drive/v1/files/:file_token/new_comments` (`create_v2`) API throughout. If no position is specified, `anchor` is omitted to create a whole-document comment; if `--selection-with-ellipsis` or `--block-id` is specified, `anchor.block_id` is passed to create a partial comment. A docx URL/token or an old-version doc URL (whole-document comments only) can be passed directly, as can a wiki URL that ultimately resolves to doc/docx.

## Commands

```bash
# Default: add a whole-document comment when no position is specified
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --content '[{"type":"text","text":"Please add the release notes"}]'

# A whole-document comment can also be stated explicitly. Old-version doc URLs support whole-document comments only
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/doc/<DOC_ID>" \
  --full-comment \
  --content '[{"type":"text","text":"Please add background information for the old-version document"}]'

# A wiki link also works; the shortcut first resolves it to the actual doc/docx token
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/wiki/<WIKI_TOKEN>" \
  --content '[{"type":"text","text":"A whole-document comment is needed here"}]'

# Add a partial comment on matching text in a docx document
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "process" \
  --content '[{"type":"text","text":"Please add a description of the process"}]'

# Wiki links support partial comments too, but the resolved result must be docx
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/wiki/<WIKI_TOKEN>" \
  --selection-with-ellipsis "process" \
  --content '[{"type":"text","text":"Please add more detail on the development steps"}]'

# Combine text, @user and link elements
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "process" \
  --content '[{"type":"text","text":"Please: "},{"type":"mention_user","text":"ou_xxx"},{"type":"text","text":" handle this, see "},{"type":"link","text":"https://example.com"}]'

# If you know the block_id, skip MCP and create a partial comment directly
lark-cli drive +add-comment \
  --doc "<DOCX_TOKEN>" \
  --block-id "<BLOCK_ID>" \
  --content '[{"type":"text","text":"comment content"}]'

# If you need the lower-level native API, you can also call the V2 protocol directly
lark-cli schema drive.file.comments.create_v2

lark-cli drive file.comments create_v2 \
  --params '{"file_token":"<DOC_TOKEN>"}' \
  --data '{"file_type":"docx","reply_elements":[{"type":"text","text":"whole-document comment content"}]}'

# Preview the underlying call chain
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "process" \
  --content '[{"type":"text","text":"Please add a description of the process"}]' \
  --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--doc` | Yes | Document URL / token, or a wiki URL that resolves to `doc`/`docx`. A raw token is treated as `docx` by default. For an old-version `doc`, pass a URL or wiki link |
| `--content` | Yes | `reply_elements` JSON array string. Example: `'[{"type":"text","text":"text"},{"type":"mention_user","text":"ou_xxx"},{"type":"link","text":"https://example.com"}]'` |
| `--full-comment` | No | States explicitly that a whole-document comment is created. Without `--selection-with-ellipsis` / `--block-id`, the comment is a whole-document one by default anyway |
| `--selection-with-ellipsis` | One of the two for partial comments | Expression locating the target text. Supports plain text or `start...end`. Mutually exclusive with `--block-id` |
| `--block-id` | One of the two for partial comments | Use directly if you know the target block ID. Mutually exclusive with `--selection-with-ellipsis` |

## Behavior

- **No need to fetch document content in advance**: with `--selection-with-ellipsis`, the shortcut internally calls `locate-doc` automatically to find the position of the target text, so there is no need to call `docs +fetch` first to fetch the document.
- If `--selection-with-ellipsis` / `--block-id` are not passed, the shortcut creates a **whole-document comment** by default. `--full-comment` may also be passed explicitly.
- Whole-document comments support `docx`, old-version `doc` URLs, and wiki URLs that ultimately resolve to `doc`/`docx`.
- If `--selection-with-ellipsis` or `--block-id` is passed, the shortcut creates a **partial comment (comment on a selection)**. This mode supports only `docx` and wiki URLs that ultimately resolve to `docx`.
- `--content` takes an array of structured comment elements. `type` supports `text`, `mention_user` and `link`. For ease of writing, `mention_user` / `link` elements may put the user ID or link address directly in the `text` field, and the shortcut converts it into the fields the OpenAPI requires.
- When a partial comment goes through `locate-doc`, `limit=10` is always used internally.
- If `locate-doc` matches several places, the shortcut aborts and tells you to narrow `--selection-with-ellipsis` further. Manually specifying the match number is not supported.
- Before writing the comment, a request body conforming to the OpenAPI definition is generated automatically:
- Unified API: `POST /new_comments`
- Unified fields: `file_type` + `reply_elements`
- Whole-document comment: `anchor` omitted
- Partial comment: `anchor.block_id` passed
- `--dry-run` only previews the call chain and request body; nothing is actually written.
- If you need lower-level control, you can use `lark-cli schema drive.file.comments.create_v2` + `lark-cli drive file.comments create_v2`.

> [!CAUTION]
> This is a **write operation** —— you MUST confirm the intent of the user before running it.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
