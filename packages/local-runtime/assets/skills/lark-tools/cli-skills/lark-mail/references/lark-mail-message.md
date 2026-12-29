# mail +message

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Read the full content of a specified mail, including mail headers, body (plain text + optional HTML), and a unified `attachments` list (covering regular attachments and inline images).

The CLI builds the final JSON in two stages:
- Safe mail metadata fields are passed through as is
- Body, attachment, and helper fields are derived by the shortcut

Shortcut for this skill: `lark-cli mail +message`. Internal steps:
1. `GET /open-apis/mail/v1/user_mailboxes/{mailbox}/messages/{message_id}` — Fetch the full mail content

## Commands

```bash
# Read one mail (HTML body included by default)
lark-cli mail +message --message-id <message-id>

# Plain text body only (smaller payload, suited to AI processing)
lark-cli mail +message --message-id <message-id> --html=false

# Specify the mailbox
lark-cli mail +message --mailbox user@example.com --message-id <message-id>

# JSON output (script friendly)
lark-cli mail +message --message-id <message-id> --format json

# Dry Run
lark-cli mail +message --message-id <message-id> --dry-run
```

## Parameters

| Parameter | Required | Default | Description |
|------|------|--------|------|
| `--message-id <id>` | Yes | — | Mail ID |
| `--mailbox <email>` | No | Current user | Email address (`user_mailbox_id`) |
| `--html` | No | true | Whether to return the HTML body (`false` returns plain text only, saving bandwidth) |
| `--format <mode>` | No | json | Output format: `json` (default) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | No | — | Print the request only, do not execute |

## Return value

On success it returns a `{"ok": true, "data": ...}` structure, and the `data` field contains:

```json
{
  "message_id":               "mail ID",
  "thread_id":                "thread ID",
  "smtp_message_id":          "RFC 2822 Message-ID",
  "subject":                  "mail subject",
  "head_from":                {"mail_address": "alice@example.com", "name": "Alice"},
  "to":                       [{"mail_address": "bob@example.com", "name": "Bob"}],
  "cc":                       [{"mail_address": "carol@example.com", "name": "Carol"}],
  "bcc":                      [],
  "date":                     "Thu, 19 Mar 2026 16:33:02 +0800",
  "in_reply_to":              "<original@domain>",
  "reply_to":                 "reply-to@domain",
  "reply_to_smtp_message_id": "reply-to@domain",
  "references":               ["<a@domain>", "<b@domain>"],
  "internal_date":            "1748000000000",
  "date_formatted":           "2026-03-19 16:33",
  "message_state":            1,
  "message_state_text":       "received",
  "folder_id":                "INBOX",
  "label_ids":                ["UNREAD"],
  "priority_type":            "1",
  "priority_type_text":       "high",
  "security_level": {
    "is_risk": true,
    "risk_banner_level": "DANGER",
    "risk_banner_reason": "UNAUTH_EXTERNAL",
    "is_header_from_external": true,
    "via_domain": "example.com",
    "spam_banner_type": "USER_RULE",
    "spam_user_rule_id": "76180000000025388",
    "spam_banner_info": "blocked.example.com"
  },
  "body_plain_text":          "Hi Bob, ...",
  "body_preview":             "Hi Bob, ...",
  "body_html":                "<html>...</html>",
  "attachments": [
    {
      "id":              "att_xxx",
      "filename":        "report.pdf",
      "attachment_type": 1,
      "is_inline":       false
    },
    {
      "id":           "att_yyy",
      "filename":     "logo.png",
      "content_type": "image/png",
      "is_inline":    true,
      "cid":          "logo@cid"
    }
  ]
}
```

### Field descriptions

> Note: use `--format json` to get structured output. All JSON output is uniformly wrapped in a `{"ok": true, "data": ...}` structure.

| Field | Description |
|------|------|
| `message_id` | Mail ID |
| `thread_id` | Thread ID |
| `subject` | Mail subject |
| `head_from` | Sender object: `{mail_address, name}` |
| `to` | Recipient list: `[{mail_address, name}]` |
| `cc` | CC list: `[{mail_address, name}]` |
| `bcc` | BCC list: `[{mail_address, name}]` |
| `date` | Time in the EML (milliseconds) |
| `date_formatted` | Readable send time, e.g. `"2026-03-19 16:33"` |
| `smtp_message_id` | SMTP Message-ID conforming to RFC 2822 |
| `in_reply_to` | In-Reply-To mail header |
| `references` | References mail header; list of ancestor SMTP message IDs |
| `internal_date` | Created/received/sent time (milliseconds) |
| `message_state` | Mail state: `1` = received, `2` = sent, `3` = draft |
| `message_state_text` | `"unknown"` / `"received"` / `"sent"` / `"draft"` |
| `folder_id` | Folder ID. Values: `INBOX`, `SENT`, `SPAM`, `ARCHIVED`, `STRANGER`, or a custom folder ID |
| `label_ids` | List of label IDs |
| `priority_type` | Priority value: `0` = no priority, `1` = high, `3` = normal, `5` = low |
| `priority_type_text` | `"unknown"` / `"high"` / `"normal"` / `"low"` |
| `draft_id` | Mail draft ID. Can be obtained from the list drafts API |
| `reply_to` | Reply-To mail header |
| `reply_to_smtp_message_id` | Reply-To SMTP Message-ID |
| `body_plain_text` | **Recommended body field for LLM reading**. Already base64url-decoded and cleaned of ANSI escapes |
| `body_preview` | First 100 characters of the plain text body, for a quick preview |
| `body_html` | Original HTML body. Omitted when `--html=false` |
| `attachments` | Unified list of regular attachments and inline images |
| `attachments[].id` | Attachment ID (used with the download URL API) |
| `attachments[].filename` | Attachment file name |
| `attachments[].content_type` | Attachment MIME type |
| `attachments[].attachment_type` | Attachment type: `1` = regular attachment, `2` = extra-large attachment |
| `attachments[].is_inline` | `true` = inline image, `false` = regular attachment |
| `attachments[].cid` | Content-ID of an inline image (corresponds to the `<img src="cid:...">` reference in the HTML body) |

### security_level

Returned when the server has risk metadata for the mail.

| Field | Description |
|------|------|
| `is_risk` | Boolean. `true` means the mail is flagged as risky |
| `risk_banner_level` | Risk level. Values: `WARNING`, `DANGER`, `INFO` |
| `risk_banner_reason` | Risk reason. Values: `NO_REASON`, `IMPERSONATE_DOMAIN` (look-alike domain impersonation), `IMPERSONATE_KP_NAME` (key person name impersonation), `UNAUTH_EXTERNAL` (unauthenticated external domain), `MALICIOUS_URL`, `MALICIOUS_ATTACHMENT`, `PHISHING`, `IMPERSONATE_PARTNER` (partner impersonation), `EXTERNAL_ENCRYPTION_ATTACHMENT` (external encrypted attachment) |
| `is_header_from_external` | Boolean. `true` means the sender is from an external domain |
| `via_domain` | SPF/DKIM domain shown when the mail was sent on behalf of someone or forged, e.g. `"larksuite.com"` |
| `spam_banner_type` | Spam reason. Values: `USER_REPORT` (reported by user), `USER_BLOCK` (blocked by user), `ANTI_SPAM` (system judged it spam), `USER_RULE` (matched an inbox rule), `BLOCK_DOMIN` (domain blocked by user), `BLOCK_ADDRESS` (address blocked by user) |
| `spam_user_rule_id` | ID of the matched inbox rule |
| `spam_banner_info` | Address or domain that matched the user blocklist, e.g. `"larksuite.com"` |

## Notes

- **JSON output can be used directly** — it is valid UTF-8 JSON by default and can be read directly, with no extra encoding conversion.
- `<` / `>` in `body_html` in the JSON output may appear as `\u003c` / `\u003e` (JSON-safe escaping, content unchanged; `jq -r` restores it).
- `mail +message` no longer fetches attachment/image download URLs by default. This keeps mail detail reads lighter, and callers can request URLs separately when needed.
- View the raw HTML:

```bash
# jq -r handles the JSON escaping automatically and prints the raw HTML
lark-cli mail +message --message-id <id> --format json | jq -r '.data.body_html'
```

## Typical scenarios

### Read mail → summarize → reply

```bash
# 1. Read the mail (plain text only, smaller payload)
lark-cli mail +message --message-id <id> --html=false --format json

# 2. Have the LLM analyze body_plain_text and draft a reply

# 3. Send the reply
lark-cli mail +reply --message-id <id> --body "..."
```

### Fetching attachment or inline image download URLs on demand

```bash
# 1. Read the mail and get attachment IDs from .data.attachments[]
lark-cli mail +message --message-id <id> --format json

# 2. Fetch download URLs only for the IDs you need
lark-cli schema mail.user_mailbox.message.attachments.download_url
lark-cli mail user_mailbox.message.attachments download_url \
  --params '{"user_mailbox_id":"me","message_id":"<id>","attachment_ids":["att_xxx","att_yyy"]}'
```

Regular attachments and inline images use the same native API `user_mailbox.message.attachments download_url` (no shortcut wrapper); just pass `attachments[].id`.

## Related commands

- `lark-cli mail +thread` — Read all mail in a thread
- `lark-cli mail +reply` — Reply to mail
- `lark-cli mail +forward` — Forward mail
- `lark-cli mail user_mailbox.message.attachments download_url` — Get mail attachment/image download URLs on demand
- `lark-cli mail user_mailbox.messages list` — List inbox mail (get `message_id`)
