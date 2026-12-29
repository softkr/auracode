# mail +reply-all

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Reply-all handles the following automatically:
- Automatically aggregates the original sender, original To, and original Cc
- Automatically excludes the current user address to avoid replying to yourself
- Automatically maintains thread headers (`In-Reply-To` / `References`)

> **Draft by default**: `+reply-all` saves a mail draft by default and does not send immediately. To send immediately, add the `--confirm-send` parameter (use only after the user explicitly confirms).

Shortcut for this skill: `lark-cli mail +reply-all`.

## CRITICAL — Send workflow (MUST follow)

By default this command **only saves a mail draft** and does not send mail. Reply-all sends to **all** original recipients, so when sending is needed you **MUST** follow these steps:

**Step 1** — Create the reply-all draft (without `--confirm-send`):
```bash
lark-cli mail +reply-all --message-id <mail-ID> --body '<reply body>'
```
→ returns `draft_id`

**Step 2** — Show the user a reply summary (target mail, reply content, full recipient list To/Cc) and ask them to confirm sending

**Step 3** — Once the user explicitly agrees, send that draft:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id returned in Step 1>"}'
```

**Skipping Step 1 and using `--confirm-send` directly is forbidden. Executing Step 3 without the user's explicit consent is also forbidden.**

## Commands

```bash
# Reply all (draft by default) — HTML recommended
lark-cli mail +reply-all --message-id <mail-ID> --body '<p><b>Done</b>. See the details below.</p>'

# Reply all while adding recipients/CC (draft)
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>Sharing a progress update</p>' --to lead@example.com --cc pm@example.com

# Exclude some addresses from the reply list (draft)
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>See above</p>' --remove bot@example.com,noreply@example.com

# Insert inline images while replying all (recommended: use relative paths directly; they are resolved automatically)
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>See the image: <img src="./logo.png" /></p>'

# Plain-text reply-all (use only when the content is very simple)
lark-cli mail +reply-all --message-id <mail-ID> --body 'Received and handled.'

# Confirm send (use only after the user explicitly confirms)
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>Received and handled.</p>' --confirm-send

# Dry Run (print the request only, do not send)
lark-cli mail +reply-all --message-id <mail-ID> --body 'Test' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--message-id <id>` | Yes | ID of the mail to reply to |
| `--body <text>` | Yes | Reply body. HTML is recommended for formatting; plain text is also supported. HTML is auto-detected from the reply body and the original mail body. `--plain-text` forces plain text mode. Relative paths in `<img src="./local.png" />` are automatically resolved as inline images (only relative paths are supported, not absolute paths) |
| `--from <email>` | No | Sender email address (EML From header). When sending from an alias (send_as), set it to the alias address and specify the owning mailbox with `--mailbox`. Defaults to the primary mail address |
| `--mailbox <email>` | No | Email address of the mailbox the draft belongs to (falls back to `--from`, then `me`). Use when the sender (`--from`) differs from the mailbox. Query available mailboxes with `accessible_mailboxes` |
| `--to <emails>` | No | Additional recipients, comma-separated (added to the automatically aggregated result) |
| `--cc <emails>` | No | Additional CC, comma-separated |
| `--bcc <emails>` | No | BCC emails, comma-separated |
| `--remove <emails>` | No | Emails to exclude from the automatically aggregated result, comma-separated |
| `--plain-text` | No | Force plain text mode (ignores all HTML auto-detection). Cannot be used with `--inline` |
| `--attach <paths>` | No | Attachment file paths, comma-separated. Relative paths |
| `--inline <json>` | No | Advanced usage: specify the inline image CID mapping manually. Using `<img src="./path" />` directly in `--body` is recommended (resolved automatically). Use this parameter only when you need exact control over CID names. Format: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, referenced in the body with `<img src="cid:mycid">`. Cannot be used with `--plain-text` |
| `--signature-id <id>` | No | Signature ID. Inserts the mailbox signature between the reply body and the quote block. Check available signatures with `mail +signature`. Cannot be used with `--plain-text` |
| `--confirm-send` | No | Confirm sending the reply (by default only a draft is saved). Use only after the user explicitly confirms |
| `--send-time <timestamp>` | No | Scheduled send time, a Unix timestamp (seconds). Must be at least the current time + 5 minutes. Use with `--confirm-send` to schedule the mail |
| `--dry-run` | No | Print the request only, do not execute |

## Return value

Default (draft mode):
```json
{
  "ok": true,
  "data": {
    "draft_id": "mail draft ID",
    "tip": "draft saved. To send: lark-cli mail user_mailbox.drafts send --params '{...}'"
  }
}
```

`--confirm-send` mode:
```json
{
  "ok": true,
  "data": {
    "message_id": "mail ID",
    "thread_id":  "thread ID"
  }
}
```

## Typical scenarios

### Scenario 1: the user says "Reply all saying I agree" (create a mail draft only)
```bash
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>Agreed. No problems.</p>'
```
→ Receive the `draft_id` and tell the user the reply-all draft has been created.

### Scenario 2: the user says "Reply all saying confirmed" (sending required)
```bash
# Step 1: Create the reply-all draft
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>Confirmed.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The reply-all draft has been created: recipients alice@, bob@, carol@, content 'Confirmed.' Shall I send it?"

# Step 3: Send once the user confirms
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### Scenario 3: the user says "Reply all at 3 PM saying confirmed" (scheduled send)
```bash
# Step 1: Create the reply-all draft
lark-cli mail +reply-all --message-id <mail-ID> --body '<p>Confirmed.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The reply-all draft has been created: recipients alice@, bob@, carol@, content 'Confirmed.' scheduled to send at <target time>. Shall I proceed?"

# Step 3: Once the user confirms, schedule the send (send_time is a Unix timestamp, at least the current time + 5 minutes)
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}' --data '{"send_time":"<unix_timestamp>"}'
```

### Scenario 4: the user says "Wait, don't reply yet" (cancel the scheduled send)
```bash
# Cancel the scheduled send (after cancellation the mail reverts to a mail draft)
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```
→ On successful cancellation the mail returns to draft state, and the user can edit it again or send it later.

## Implementation notes

- Automatic recipient rules: the original sender goes into To first, and the original To/Cc go into Cc.
- Addresses are deduplicated (case-insensitive).
- The current user address (enterprise email) is excluded automatically, and `--remove` rules are applied on top.
- Thread headers are maintained via raw EML, reusing the original `thread_id` where possible.

## Post-send follow-up

After the reply is sent successfully:

**1. Confirm delivery status** (immediate sends only — required when there is no `--send-time`)

Query delivery status with the returned `message_id`:

```bash
lark-cli mail user_mailbox.messages send_status --params '{"user_mailbox_id":"me","message_id":"<message_id returned on send>"}'
```

Status codes: 1=delivering, 2=delivery failed, retrying, 3=bounced, 4=delivered, 5=pending approval, 6=approval rejected. Briefly report the delivery result to the user, and highlight any abnormal status.

**1b. Scheduled send (`--send-time` specified)**

A scheduled send does not produce a `message_id` immediately, so `send_status` returns a "pending send" status after the scheduled send is registered. **Querying right after scheduling is not recommended**. Query after the scheduled time has passed.

To cancel a scheduled send:

```bash
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

**After cancellation the mail reverts to a mail draft**, which you can keep editing or send again later.

**2. Mark as read** (optional) — ask the user whether to mark the original mail as read. If the user agrees:

```bash
lark-cli mail user_mailbox.messages batch_modify_message --params '{"user_mailbox_id":"me"}' --data '{"message_ids":["<original-mail-ID>"],"remove_label_ids":["UNREAD"]}'
```

## Related commands

- `lark-cli mail +reply` — Reply to the sender only
- `lark-cli mail +forward` — Forward mail
- `lark-cli mail user_mailbox.messages get` — View mail details
