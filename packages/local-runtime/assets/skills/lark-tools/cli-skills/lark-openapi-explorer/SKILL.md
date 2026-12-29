---
name: lark-openapi-explorer
version: 1.0.0
description: "Lark native OpenAPI exploration: dig out native OpenAPI endpoints that the CLI does not wrap from the official documentation repository. Use when the need of the user cannot be met by existing lark-* skills or commands registered in lark-cli, so a native Lark OpenAPI must be found and called."
metadata:
  requires:
    bins: ["lark-cli"]
---

# OpenAPI Explorer

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md) to learn authentication, identity switching and security rules.

When the need of the user **cannot be covered by an existing skill or an API registered in the CLI**, use this skill to dig out the native OpenAPI endpoint level by level from the official Lark markdown documentation repository, then complete the task with a raw `lark-cli api` call.

## Documentation repository structure

The Lark OpenAPI documentation is organized as a markdown hierarchy:

```
llms.txt                          ← top-level index, lists all module document links
  └─ llms-<module>.txt            ← module document, contains a feature overview + links to the underlying API documents
       └─ <api-doc>.md            ← full description of a single API (method/path/parameters/response/error codes)
```

Documentation entry points:

| Brand | Entry URL |
|------|----------|
| Lark (Feishu) | `https://open.feishu.cn/llms.txt` |
| Lark | `https://open.larksuite.com/llms.txt` |

> All documents are written in **Chinese**. If the user converses in another language, translate the document content into that language (English, Korean, etc.) before outputting it.

## Exploration procedure

Search strictly level by level following these steps, and **do not skip steps or guess APIs**:

### Step 1: Confirm existing capabilities are insufficient

```bash
# First check whether a matching skill or registered API already exists
lark-cli <likely service> --help
```

If a matching command or shortcut already exists, use it directly; **there is no need to explore further**.

### Step 2: Locate the module in the top-level index

Fetch the top-level index with WebFetch and find the module document links relevant to the need:

```
WebFetch https://open.feishu.cn/llms.txt
  → Extraction question: "List all module document links and find the links related to <user need keywords>"
```

- For the Feishu brand, use `open.feishu.cn`
- For the Lark brand, use `open.larksuite.com`
- If the brand of the user is uncertain, default to Feishu

### Step 3: Locate the specific API in the module document

Fetch the module document with WebFetch and find the document link for the specific API:

```
WebFetch https://open.feishu.cn/llms-docs/zh-CN/llms-<module>.txt
  → Extraction question: "Find the API descriptions and document links related to <user need>"
```

### Step 4: Get the full API specification

Fetch the specific API document with WebFetch and extract the full calling specification:

```
WebFetch https://open.feishu.cn/document/server-docs/.../<api>.md
  → Extraction question: "Return the full API specification: HTTP method, URL path, path parameters, query parameters, request body fields (name/type/required/description), response fields, required permissions, error codes"
```

### Step 5: Call the API through the CLI

Call it directly with `lark-cli api`:

```bash
# GET request
lark-cli api GET /open-apis/<path> --params '{"key":"value"}'

# POST request
lark-cli api POST /open-apis/<path> --data '{"key":"value"}'

# PUT request
lark-cli api PUT /open-apis/<path> --data '{"key":"value"}'

# DELETE request
lark-cli api DELETE /open-apis/<path>
```

## Output format

When presenting exploration results to the user, organize them in this format:

1. **API name and function**: one-sentence description
2. **HTTP method and path**: `METHOD /open-apis/...`
3. **Key parameters**: list required and commonly used optional parameters
4. **Required permissions**: scope list
5. **Call example**: give the full `lark-cli api` command
6. **Notes**: rate limits, special constraints, etc.

If the user converses in English, translate all of the above into English.

## Security rules

- Before calling **write/delete APIs** (POST/PUT/DELETE), you must confirm the intent of the user
- It is recommended to preview the request with `--dry-run` first (where supported)
- Do not guess API paths or parameters; you must confirm them from the documentation
- For sensitive operations (deleting a group, removing members, etc.), explain the scope of impact to the user

## Usage scenario examples

### Scenario 1: The user needs to add people to a group (not wrapped by the CLI)

```bash
# Step 1: Confirm the CLI has no wrapper
lark-cli im --help
# → Found no create command for chat_members

# Step 2-4: Obtain the API specification by exploring the documentation
# → POST /open-apis/im/v1/chats/:chat_id/members

# Step 5: Call
lark-cli api POST /open-apis/im/v1/chats/oc_xxx/members \
  --data '{"id_list":["ou_xxx","ou_yyy"]}' \
  --params '{"member_id_type":"open_id"}'
```

### Scenario 2: The user needs to set a group announcement

```bash
# Step 1: Confirm the CLI has no wrapper
lark-cli im --help
# → No announcement-related command

# Step 2-4: Explore the documentation
# → PATCH /open-apis/im/v1/chats/:chat_id/announcement

# Step 5: Call
lark-cli api PATCH /open-apis/im/v1/chats/oc_xxx/announcement \
  --data '{"revision":"0","requests":["<html>Announcement content</html>"]}'
```

## See also

- [lark-shared](../lark-shared/SKILL.md) — authentication and global parameters
- [lark-skill-maker](../lark-skill-maker/SKILL.md) — if the discovered API needs to be solidified into a new Skill
