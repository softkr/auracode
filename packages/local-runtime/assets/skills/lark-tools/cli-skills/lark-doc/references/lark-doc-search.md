
# docs +search (Drive search: documents / Wiki / spreadsheets)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Searches Drive objects in a unified way with **user identity**, based on the Search v2 API `POST /open-apis/search/v2/doc_wiki/search`.

Although the API is named `doc_wiki/search`, results are not limited to documents / Wiki; Drive objects such as `SHEET`, `BITABLE` and `FOLDER` are returned too. It therefore suits being the resource discovery entry point for Drive objects. First locate documents, Wiki nodes, spreadsheets, Bases, folders, and related objects that the user describes as "a table / report", then go back to the corresponding business skill to operate inside the object.

This shortcut does the following.

- Automatically fills in `doc_filter` / `wiki_filter` when no scope field is specified
- Automatically syncs the common fields of `--filter` into the filters matching the search scope. `folder_tokens` is sent only to `doc_filter`, and `space_ids` only to `wiki_filter`
- Supports ISO 8601 times in `filter.open_time` / `filter.create_time` and converts them to Unix seconds automatically
- Adds `*_time_iso` for the `*_time` fields in the results (for readability)
- `title_highlighted` / `summary_highlighted` may contain highlight tags (for example `<h>` / `<hb>`)

## Commands

> **Key constraint: search keywords MUST be passed with `--query`.**
> Correct: `lark-cli docs +search --query "proposal"`
> Wrong: `lark-cli docs +search proposal`
> `+search` does not accept the form that passes the search term as a positional argument. A keyword placed right after the command does not go into `query`, which results in an empty search or unexpected results.

```bash
# Keyword search
lark-cli docs +search --query "quarterly summary"

# Search for spreadsheets / documents with "evaluation results" in the title
lark-cli docs +search --query "evaluation results"

# Title contains a keyword (by default this is a keyword search, not an exact title match)
lark-cli docs +search --query "proposal"

# Use the server-side title restriction syntax
lark-cli docs +search --query 'intitle:proposal'

# Exact phrase match
lark-cli docs +search --query '"quarterly summary"'

# Logical OR / exclusion
lark-cli docs +search --query 'proposal OR draft'
lark-cli docs +search --query 'proposal -draft'

# Exact phrase match in the title
lark-cli docs +search --query 'intitle:"quarterly summary"'

# Filter by recently opened time
lark-cli docs +search \
  --query "proposal" \
  --filter '{"open_time":{"start":"2025-09-24T00:00:00+08:00","end":"2025-12-24T23:59:59+08:00"}}'

# Filter by document owner (pass the open_id of the document owner in creator_ids, not an email / user_id)
lark-cli docs +search \
  --query "quarterly summary" \
  --filter '{"creator_ids":["ou_7890123456abcdef"]}'

# Search only the specified types
lark-cli docs +search \
  --query "evaluation results" \
  --filter '{"doc_types":["SHEET","DOCX"]}'

# Search only documents under the specified folder (folder_token usually comes from /drive/folder/<token>)
lark-cli docs +search \
  --query "proposal" \
  --filter '{"folder_tokens":["fld_123456"]}'

# Search titles only, not body / summary
lark-cli docs +search \
  --query "weekly report" \
  --filter '{"only_title":true}'

# Search comments only, not titles / body
lark-cli docs +search \
  --query "delay reason" \
  --filter '{"only_comment":true}'

# Search only documents shared in the specified group chats (up to 20 chat_id values)
lark-cli docs +search \
  --query "proposal" \
  --filter '{"chat_ids":["oc_1234567890abcdef"]}'

# Search only documents shared by the specified sharers (pass sharer open_id values in sharer_ids, up to 20)
lark-cli docs +search \
  --query "retrospective" \
  --filter '{"sharer_ids":["ou_7890123456abcdef"]}'

# Filter by creation time and specify the sort order
lark-cli docs +search \
  --query "proposal" \
  --filter '{"create_time":{"start":"2026-01-01","end":"2026-03-31"},"sort_type":"CREATE_TIME"}'

# Combine several filter conditions
lark-cli docs +search \
  --query "project retrospective" \
  --filter '{"creator_ids":["ou_7890123456abcdef"],"doc_types":["DOCX","SHEET"],"only_title":true,"sort_type":"OPEN_TIME","open_time":{"start":"2026-01-01T00:00:00+08:00"}}'

# Search only the Wiki of the specified knowledge space
lark-cli docs +search \
  --query "development standards" \
  --filter '{"space_ids":["space_1234567890fedcba"]}'

# Empty search (query not passed or an empty string): returns by default rules such as recently viewed
lark-cli docs +search

# Human-readable output
lark-cli docs +search --query "OKR" --format pretty

# Return raw JSON and page through it with page_token
lark-cli docs +search --query "proposal" --format json
lark-cli docs +search --query "proposal" --format json --page-token '<PAGE_TOKEN>'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--query <text>` | No | Search keywords. **Advanced Boolean syntax is supported** to improve search precision:<br>1. A space means AND (for example `proposal design`).<br>2. `OR` is logical OR (for example `proposal OR draft`).<br>3. `-` excludes (for example `proposal -draft`).<br>4. Double quotes `""` match a phrase exactly.<br>5. `intitle:` requires the keyword to appear in the title (for example `intitle:summary` or `intitle:"quarterly summary"`). Omitted/empty string means an empty search. **Whenever there are keywords, always pass them explicitly with `--query`; do not write them as positional arguments.** |
| `--filter <json>` | No | JSON object. Common fields apply to both `doc_filter` / `wiki_filter` by default. If `folder_tokens` is passed, only `doc_filter` is sent; if `space_ids` is passed, only `wiki_filter` is sent. The two cannot be passed together |
| `--page-size <n>` | No | Items per page (default 15, maximum 20) |
| `--page-token <token>` | No | Pagination marker (used together with `has_more`) |
| `--format` | No | Output format: json (default) \| pretty |

## Advanced `--query` syntax

The following syntax is handled by the server-side search, and suits pushing filter logic to the search side as far as possible.

- A space means AND: `proposal design`
- `OR` is logical OR: `proposal OR draft`
- `-` excludes: `proposal -draft`
- Double quotes match a phrase exactly: `"quarterly summary"`
- `intitle:` restricts to the title: `intitle:summary`
- Exact phrase match in the title: `intitle:"quarterly summary"`

## `--filter` field quick reference

`--filter` is a JSON object. Most fields apply to both `doc_filter` and `wiki_filter` by default. However, `folder_tokens` is used only on the document side and `space_ids` only on the Wiki side.

### Field ownership

- Common fields of `doc_filter` / `wiki_filter`: `creator_ids`, `doc_types`, `chat_ids`, `sharer_ids`, `only_title`, `only_comment`, `open_time`, `sort_type`, `create_time`
- Field exclusive to `doc_filter`: `folder_tokens`
- Field exclusive to `wiki_filter`: `space_ids`
- If `folder_tokens` is passed, the shortcut sends only `doc_filter`
- If `space_ids` is passed, the shortcut sends only `wiki_filter`
- If `folder_tokens` and `space_ids` are passed together, the shortcut fails immediately; a document folder scope and a knowledge space scope cannot be queried at the same time

| Field | Applies to | Type | Description |
|------|----------|------|------|
| `creator_ids` | Documents + Wiki | `string[]` | List of owners. **You must pass open_id**, not `user_id` / `union_id` / email. Example: `["ou_xxx"]`. If you only have a name, first look up the open_id with `lark-contact` |
| `doc_types` | Documents + Wiki | `string[]` | Resource type filter. Common values: `DOC`, `DOCX`, `SHEET`, `BITABLE`, `FILE`, `WIKI`, `SLIDES`, `FOLDER`, `CATALOG`, `SHORTCUT` |
| `chat_ids` | Documents + Wiki | `string[]` | List of group chat IDs. Searches only documents shared in those chats, up to 20. Usually pass the group `chat_id` (for example `oc_xxx`). If the user gives only a group name, first find the group with `lark-im` |
| `sharer_ids` | Documents + Wiki | `string[]` | List of sharers. **You must pass the sharer open_id**, up to 20. Suited to "documents someone shared". If you only have a name, first look up the open_id with `lark-contact` |
| `folder_tokens` | Documents only | `string[]` | Searches only documents under the specified Drive folders. Values usually come from the folder URL `/drive/folder/<folder_token>` |
| `space_ids` | Wiki only | `string[]` | Searches only Wiki nodes of the specified knowledge spaces |
| `only_title` | Documents + Wiki | `boolean` | Search titles only. This is not an "exact title match"; it only restricts the search scope to titles |
| `only_comment` | Documents + Wiki | `boolean` | Search comments only. Similar to `only_title`, it only restricts the search scope to the comment area. Default `false` |
| `open_time` | Documents + Wiki | `object` | Recently opened time range, supports `{ "start": "...", "end": "..." }`. The shortcut supports ISO 8601 / `YYYY-MM-DD` / Unix seconds and converts them to second timestamps automatically |
| `sort_type` | Documents + Wiki | `string` | Sort order. Common values: `DEFAULT_TYPE`, `OPEN_TIME`, `EDIT_TIME`, `EDIT_TIME_ASC`, `CREATE_TIME` |
| `create_time` | Documents + Wiki | `object` | Creation time range of the document / Wiki; same structure as `open_time` |

### Field usage recommendations

- `creator_ids`: suited to "find documents / tables / Wiki created by a particular person". If the user gives only a name, do not guess the ID; first look up the `open_id` of that person.
- `doc_types`: use only when the user **explicitly specifies a resource type**; suited to narrowing the resource type first. Explicit type words map as follows: `table / spreadsheet -> ["SHEET"]`, `Base / base / bitable -> ["BITABLE"]`, `Wiki / wiki -> ["WIKI"]`, `folder -> ["FOLDER"]`, `ordinary document` or an explicit request to "look only at the document type and exclude tables / Wiki" -> `["DOC","DOCX"]`. Do not add `DOC` / `DOCX` by default just because the user said "document" in speech. In many situations "document" is only a general way of referring to Drive objects.
- `chat_ids`: suited to "search documents shared in a certain group" or "see the proposals in a certain group chat". If the user gives only a group name, first switch to `lark-im`, obtain the `chat_id` with group search, then return to `docs +search`.
- `sharer_ids`: suited to "find documents a certain person shared" or "see material a certain colleague forwarded to me". If the user gives only a name, do not guess the ID; first look up the sharer `open_id` with `lark-contact`.
- `folder_tokens`: suited to "search documents inside a certain Drive folder". It is not the knowledge space `space_id`, so do not mix them up.
- `only_title`: suited to the "title contains a certain word" case. If the user clearly expresses a title restriction, you can also use `intitle:` directly in `--query`. If the user wants an "exact title match", prefer `intitle:"full title"`, and confirm exactness on the client if necessary.
- `only_comment`: suited to "a certain word is mentioned in comments" or "find only matters discussed in the comment area". Like `only_title`, it narrows the search scope to a particular area, here the comment area.
- `open_time`: suited to expressions such as "recently opened / recently viewed". If the user states a relative time, first convert it into an explicit absolute time before passing it.
- `sort_type`: `CREATE_TIME_ASC` is marked "not yet supported" in the protocol, and `ENTITY_CREATE_TIME_ASC` / `ENTITY_CREATE_TIME_DESC` are deprecated, so by default do not use them on your own initiative.
- `create_time`: suited to conditions such as "newly created this year" or "created last month". If `start` / `end` are not written, the protocol default window is from "1 year before the request time" to "the request time".

### Common `--filter` JSON snippets

```json
{"creator_ids":["ou_7890123456abcdef"]}
{"doc_types":["SHEET","DOCX"]}
{"chat_ids":["oc_1234567890abcdef"]}
{"sharer_ids":["ou_7890123456abcdef"]}
{"folder_tokens":["fld_123456"]}
{"only_title":true}
{"only_comment":true}
{"open_time":{"start":"2026-01-01T00:00:00+08:00","end":"2026-03-31T23:59:59+08:00"},"sort_type":"OPEN_TIME"}
{"create_time":{"start":"2026-01-01","end":"2026-03-31"},"sort_type":"CREATE_TIME"}
{"space_ids":["space_1234567890fedcba"]}
```

## Reading the results

- `result_meta.doc_types == SHEET`: a spreadsheet; switch to `lark-sheets` afterwards
- Other types: continue with the corresponding skill or API

## Decision rules

- Passing parameters: if the user gave search keywords, you MUST use `--query "<keywords>"` explicitly. Do not generate positional-argument forms such as `lark-cli docs +search proposal` or `lark-cli docs +search xxx (search keywords)`.
- Query semantics: you must use the advanced --query syntax (intitle:, "", - and so on) first to push filter logic to the server. When the user asks that "the title is exactly X", use --query "intitle:\"X\"" directly; doing a fuzzy search first and then a second filtering pass on the client is strictly forbidden. Client-side filtering is allowed only for complex local comparisons that the server syntax cannot handle, and you MUST remove the highlight tags in title_highlighted before comparing.
- Entity completion: if the user wants to search by "documents shared in a certain group", first get the `chat_id` with `lark-im` and fill in `chat_ids`. To search by "documents shared by a certain person", first get the `open_id` with `lark-contact` and fill in `sharer_ids`.
- Zero-result fallback: if you added `doc_types` because of an explicit type constraint from the user and there are 0 results, you may say "Nothing was found for the specified type". Suggest widening the type and retrying only if that does not violate an explicit constraint of the user.
- Choosing the entry point: when the user says "find the table title", "find the spreadsheet named `X`" or "search for a certain report", also use `docs +search` by default. Do not misuse `sheets +find` for cross-file search.
- Pagination strategy: by default return only the **first page** and explain `has_more` / `page_token`. Keep paging only when the user explicitly asks for "all results", "keep going to the next page", "a full scan", "every result" or "the complete list".
- Page limit: even if the user asks for everything, fetch at most **5 pages** first in one turn (about 100 items at most with the default `page-size=20`). On reaching the limit, first report the current progress and whether there are more pages, and let the user decide whether to continue with the next batch.
- Meaning of totals: `total` is the total number of search results from the OpenAPI and may not equal the exact count after a second filtering pass on the client. In situations that depend on local filtering, deduplication or exact title matching, do not promise an "exact total" by default.
- Raw return: if the user asks to "return the API data as is / return the raw data", prefer `--format json`, and do not apply extra exact title filtering or rewrite it as a summary.
- Time expressions: when the user states a relative time such as "3 to 6 months ago" or "within the last half year", first convert it into an explicit absolute time, then write it to `filter.open_time` / `filter.create_time`.
- Handoff between skills: if the search target is a particular spreadsheet, return the locating information such as the matched title, URL and token, then switch to `lark-sheets` to continue the follow-up work; do not treat `docs +search` as a query inside the object.

## Permissions

| Operation | Required scope |
|------|-----------|
| Search Drive objects (including document / Wiki / table resource discovery) | `search:docs:read` |
