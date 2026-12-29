# mail +thread

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Read all mail in a specified thread in ascending order of send time. Each mail has the same structure as `+message`.

In the implementation, each `messages[]` item is built the same way as `mail +message`: security metadata fields are passed through, and body/attachment helper fields are derived by the shortcut. Each mail uses a unified `attachments[]` list containing both regular attachments and inline images.

Shortcut for this skill: `lark-cli mail +thread`. It calls the following internally:
- `GET /open-apis/mail/v1/user_mailboxes/{mailbox}/threads/{thread_id}` — Fetch the full content of all mail in the thread

## Commands

```bash
# Read the whole thread
lark-cli mail +thread --thread-id <thread-id>

# Plain text body only (smaller payload, suited to AI processing)
lark-cli mail +thread --thread-id <thread-id> --html=false

# Specify the mailbox
lark-cli mail +thread --mailbox user@example.com --thread-id <thread-id>

# JSON output
lark-cli mail +thread --thread-id <thread-id> --format json

# Dry Run
lark-cli mail +thread --thread-id <thread-id> --dry-run
```

## Parameters

| Parameter | Required | Default | Description |
|------|------|--------|------|
| `--thread-id <id>` | Yes | — | Thread ID (`thread_id`) |
| `--mailbox <email>` | No | Current user | Email address (`user_mailbox_id`) |
| `--html` | No | true | Whether to return the HTML body (`false` returns plain text only, saving bandwidth) |
| `--format <mode>` | No | json | Output format: `json` (default) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | No | — | Print the request only, do not execute |

## Return value

On success it returns a `{"ok": true, "data": ...}` structure, and the `data` field contains:

```json
{
  "thread_id":     "thread ID",
  "message_count": 2,
  "messages": [
    { "...same as the +message output structure (oldest first)..." },
    { "......" }
  ]
}
```

Top-level fields:

| Field | Description |
|------|------|
| `thread_id` | Thread ID requested with `--thread-id` |
| `message_count` | Number of mails fetched successfully |
| `messages` | Mail list in ascending `internal_date` order (oldest first) |

Each `messages[]` item uses the same structure as [`mail +message`](./lark-mail-message.md#return-value). For the full field list see [`+message` field descriptions](./lark-mail-message.md#field-descriptions) and [`+message` security_level](./lark-mail-message.md#security_level).

> Note: use `--format json` to get structured output. All JSON output is uniformly wrapped in a `{"ok": true, "data": ...}` structure.

## Notes

- **JSON output can be used directly** and can be read directly, with no extra encoding conversion.
- `<` / `>` in `messages[].body_html` in the JSON output may appear as `\u003c` / `\u003e` (JSON-safe escaping, content unchanged; `jq -r` restores it).
- `mail +thread` no longer fetches attachment/image download URLs when reading a thread. If a later step needs URLs, call the native attachment URL API with the specific `message_id` and `attachment_ids`.
- As with `+message`, regular attachments and inline images are all in `messages[].attachments[]` and use the same `user_mailbox.message.attachments download_url` API.
- View the raw HTML of a specific mail:

```bash
lark-cli mail +thread --thread-id <thread_id> --format json | jq -r '.data.messages[0].body_html'
```

## Typical scenarios

### View the thread timeline → generate a summary

```bash
# 1. Get the thread_id from a specific mail
lark-cli mail +message --message-id <id> --html=false --format json | jq '.data.thread_id'

# 2. Read the whole thread (plain text only)
lark-cli mail +thread --thread-id <thread_id> --html=false --format json

# 3. Have the LLM analyze messages[].body_plain_text and generate a thread summary
```

### Replying to the latest mail in a thread

```bash
# Get the message_id of the latest mail
lark-cli mail +thread --thread-id <thread_id> --html=false --format json | \
  jq '.data.messages[-1].message_id'

# Reply
lark-cli mail +reply --message-id <last_message_id> --body "..."
```

## Related commands

- `lark-cli mail +message` — Read one mail
- `lark-cli mail +reply` — Reply to mail
- `lark-cli mail +forward` — Forward mail
- `lark-cli mail user_mailbox.message.attachments download_url` — Get mail attachment/image download URLs on demand
- `lark-cli mail user_mailbox.messages list` — List inbox mail (check `thread_id`)
