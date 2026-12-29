# mail +messages

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Read the full content of multiple mails at once by passing a comma-separated `message_id` list.

This shortcut is the batch version of `mail +message`. Each returned `messages[]` item uses the same normalized structure as `+message`: safe metadata fields are passed through, and body and helper fields are derived by the shortcut.

Prefer this shortcut over the native `mail user_mailbox.messages batch_get` API because:
- Body fields are base64url-decoded
- The output structure is normalized per mail
- Unavailable message IDs are listed explicitly

Shortcut for this skill: `lark-cli mail +messages`. Internal steps:
1. `POST /open-apis/mail/v1/user_mailboxes/{mailbox}/messages/batch_get` — Batch fetch mail
2. Normalize the output for each returned mail using the same rules as `+message`

## Commands

```bash
# Read multiple mails (HTML body included by default)
lark-cli mail +messages --message-ids <id1>,<id2>,<id3>

# Plain text body only (smaller payload, suited to AI processing)
lark-cli mail +messages --message-ids <id1>,<id2>,<id3> --html=false

# Specify the mailbox
lark-cli mail +messages --mailbox user@example.com --message-ids <id1>,<id2>

# JSON output
lark-cli mail +messages --message-ids <id1>,<id2> --format json

# Dry Run
lark-cli mail +messages --message-ids <id1>,<id2> --dry-run
```

## Parameters

| Parameter | Required | Default | Description |
|------|------|--------|------|
| `--message-ids <id1,id2,...>` | Yes | — | Comma-separated list of mail IDs |
| `--mailbox <email>` | No | Current user | Email address (`user_mailbox_id`) |
| `--html` | No | true | Whether to return the HTML body (`false` returns plain text only, saving bandwidth) |
| `--format <mode>` | No | json | Output format: `json` (default) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | No | — | Print the request only, do not execute |

## Return value

On success it returns a `{"ok": true, "data": ...}` structure, and the `data` field contains:

```json
{
  "messages": [
    { "...same as the +message output structure..." }
  ],
  "total": 1,
  "unavailable_message_ids": ["msg-2"]
}
```

Top-level fields:

| Field | Description |
|------|------|
| `messages` | List of returned mails, in the same order as the requested `--message-ids`, excluding IDs the API did not return |
| `total` | Number of mails returned successfully |
| `unavailable_message_ids` | List of IDs that were requested but for which the Mail API returned no details |

Each `messages[]` item uses the same structure as [`mail +message`](./lark-mail-message.md#return-value). For the full field list see [`+message` field descriptions](./lark-mail-message.md#field-descriptions) and [`+message` security_level](./lark-mail-message.md#security_level).

> Note: use `--format json` to get structured output. All JSON output is uniformly wrapped in a `{"ok": true, "data": ...}` structure.

## Notes

- **JSON output can be used directly** and can be read directly, with no extra encoding conversion.
- When you only need to read one mail, use `+message`.
- `--message-ids` has no fixed upper limit. The shortcut internally splits large lists into multiple batch API calls automatically.
- `<` / `>` in `messages[].body_html` in the JSON output may appear as `\u003c` / `\u003e` (JSON-safe escaping, content unchanged; `jq -r` restores it).
- `mail +messages` returns attachment metadata only. If a later step needs download URLs, call the native attachment URL API with the specific `message_id` and `attachment_ids`.
- As with `+message`, regular attachments and inline images are all in `messages[].attachments[]` and use the same `user_mailbox.message.attachments download_url` API.

## Typical scenarios

### Batch summarizing several known mails

```bash
# Read multiple mails at once
lark-cli mail +messages --message-ids <id1>,<id2>,<id3> --html=false --format json

# Have the LLM analyze .data.messages[].body_plain_text and produce grouped summaries
```

### Comparing the content of several mails before deciding

```bash
# Get the normalized output of multiple mails
lark-cli mail +messages --message-ids <id1>,<id2> --html=false --format json

# Examine subject/from/body_preview or body_plain_text to compare intent and next actions
```

## Related commands

- `lark-cli mail +message` — Read one mail
- `lark-cli mail +thread` — Read all mail in a thread
- `lark-cli mail +reply` — Reply to mail
- `lark-cli mail +forward` — Forward mail
- `lark-cli mail user_mailbox.message.attachments download_url` — Get mail attachment/image download URLs on demand
