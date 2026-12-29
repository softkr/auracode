
# mail +triage

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Check inbox mail summaries (date / from / subject / message_id). Use for quickly browsing and deciding which mail to read.

## Usage

```bash
# Default: inbox mail (20 items by default, table format by default)
lark-cli mail +triage

# View unread mail in the inbox
lark-cli mail +triage --filter '{"folder":"inbox","is_unread":true}'

# Full-text search
lark-cli mail +triage --query "contract approval"

# Search by sender / subject
lark-cli mail +triage --filter '{"from":["boss@example.com"],"subject":"quarterly report"}'

# Search by time range (e.g. "last week's mail")
lark-cli mail +triage --query "project review" --filter '{"time_range":{"start_time":"2026-03-16T00:00:00+08:00","end_time":"2026-03-22T23:59:59+08:00"}}'

# Specify a folder
lark-cli mail +triage --filter '{"folder":"sent"}'

# System labels (can be passed via folder or label; automatically converted to folder when searching)
lark-cli mail +triage --filter '{"folder":"flagged"}'
lark-cli mail +triage --filter '{"label":"important"}'
lark-cli mail +triage --filter '{"label":"重要邮件"}'

# json/data formats can be processed with jq
lark-cli mail +triage --format json | jq '.messages[].subject'

# Pagination: fetch 10 first, then query the next page with page_token
lark-cli mail +triage --max 10 --format json
# The output includes page_token; pass it in the next request
lark-cli mail +triage --page-token 'list:FfccvoqPd...' --max 10 --format json

# --page-size is an alias of --max
lark-cli mail +triage --page-size 10
```

## Parameters

| Parameter | Default | Description |
|------|------|------|
| `--filter <json>` | — | Filter conditions (see the field descriptions below) |
| `--query <text>` | — | Full-text search keyword |
| `--format <mode>` | `table` | `table` / `json` / `data` (`json` and `data` both output an object containing pagination information) |
| `--max <n>` | `20` | Maximum number of results (1-400); pages are fetched automatically internally |
| `--page-size <n>` | — | Alias of `--max` with the same meaning. If both are given, `--page-size` takes precedence |
| `--page-token <token>` | — | Page token returned by the previous response. Passing it continues fetching from that position. The token carries a `search:` or `list:` prefix indicating its source path, and the two cannot be mixed |
| `--labels` | — | Additionally show the labels column in table format |
| `--mailbox <id>` | `me` | Mail address |

### Fields supported by `--filter`

| Field | Type | Description |
|------|------|------|
| `folder` | string | Folder name filter. Fixed values for system folders: `inbox`/`sent`/`draft`/`trash`/`spam`/`archive`/`priority`/`flagged`/`other`/`scheduled`; custom folder names are also supported. Subfolders use the `parent_name/child_name` format and can be checked with the folder list API |
| `folder_id` | string | Folder ID; takes precedence over `folder`. System values: `INBOX`/`SENT`/`DRAFT`/`TRASH`/`SPAM`/`ARCHIVED`; custom folders use numeric IDs |
| `label` | string | Custom label name filter. Sub-labels use the `parent_name/child_name` format and can be checked with the label list API |
| `label_id` | string | Label ID; takes precedence over `label`. Custom labels use numeric IDs |
| `is_unread` | boolean | Whether unread |
| `from` | string[] | Sender |
| `to` | string[] | Recipient |
| `subject` | string | Subject keyword |
| `has_attachment` | boolean | Whether there are attachments |
| `time_range` | object | Time range `{"start_time":"2026-01-01T00:00:00+08:00","end_time":"..."}` |

> **System labels**: `IMPORTANT`/`FLAGGED`/`OTHER` can be passed via `folder` or `label` (the Chinese aliases `重要邮件`/`已加旗标`/`其他邮件` and the search names `priority`/`flagged`/`other` are also supported). They are automatically converted to the folder field when searching and to label_id when listing. The label list API does not return these three system labels.
>
> **⚠️ Note**: use `"is_unread":true` when querying unread mail.
Run `mail +triage --print-filter-schema` to see the full field descriptions.

## Output

### `--format json` / `--format data`

The two formats produce the same output: an object containing pagination information:

```json
{
  "messages": [
    {
      "message_id": "SEU2...",
      "date": "Fri, 21 Mar 2026 11:40:00 +0800",
      "from": "Alice <alice@example.com>",
      "subject": "Weekly update",
      "labels": "INBOX,UNREAD"
    }
  ],
  "count": 20,
  "has_more": true,
  "page_token": "list:FfccvoqPd_loLhtcRx8cx..."
}
```

- `has_more`: whether there is a next page
- `page_token`: pass it to `--page-token` to get the next page. An empty string means the end has been reached
- The token prefix `search:` / `list:` indicates the source API path; they cannot be mixed

### `table` format

`page_token` information is printed to stderr, with the `--query`/`--filter` arguments appended automatically for fetching the next page easily:
```text
15 message(s)
next page: mail +triage --query 'contract approval' --page-token 'search:abc123...'
tip: use mail +message --message-id <id> to read full content
```

### Notes on search pagination

Pagination results on the search path (using `--query` or filters such as `from`/`to`/`subject`) are consistent **within the same page chain** (no duplicates, no omissions). However, separately started searches with different `--max` values may return a different sort order; this is inherent behavior of the search API. The list path (using only `folder`/`label` filters) has no such limitation.

## See also

- [lark-mail](../SKILL.md) — Mail domain overview
- [lark-mail-watch](lark-mail-watch.md) — Real-time monitoring of new mail
