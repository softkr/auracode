# mail +reply

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Replies to the specified mail and handles the following automatically:
- Subject prefix `Re: ` (not stacked again if a common reply prefix is already present)
- Default recipient is the sender of the original mail
- Maintains the mail thread with RFC 2822 thread headers (`In-Reply-To` / `References`)

> **Draft mode by default**: `+reply` saves a mail draft by default and does not send immediately. To send immediately, use the `--confirm-send` parameter (explicit user confirmation required). **Prefer `+reply` over `+draft-create`** to create reply drafts, because `+reply` handles the subject, recipients, and thread headers automatically.

Shortcut for this skill: `lark-cli mail +reply`. Internal steps:
1. `GET /open-apis/mail/v1/user_mailboxes/me/messages/{message_id}` — Fetch the original mail metadata
2. `GET /open-apis/mail/v1/user_mailboxes/me/profile` — Fetch the primary mail address (`primary_email_address`, filled into the default From header)
3. `POST /open-apis/mail/v1/user_mailboxes/me/drafts` — Create a mail draft
4. `POST /open-apis/mail/v1/user_mailboxes/me/drafts/{draft_id}/send` — Send the draft (runs only when `--confirm-send` is specified)

## CRITICAL — Send workflow (MUST follow)

By default this command **only saves a mail draft** and does not send mail. When sending is needed you **MUST** follow these steps:

**Step 1** — Create the reply draft (without `--confirm-send`):
```bash
lark-cli mail +reply --message-id <mail-ID> --body '<reply body>'
```
→ returns `draft_id`

**Step 2** — Show the user a reply summary (target mail, reply content, recipients) and ask them to confirm sending

**Step 3** — Once the user explicitly agrees, send that draft:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id returned in Step 1>"}'
```

**Skipping Step 1 and using `--confirm-send` directly is forbidden. Executing Step 3 without the user's explicit consent is also forbidden.**

## Commands

```bash
# Reply to one mail (draft by default, returns draft_id) — HTML recommended
lark-cli mail +reply --message-id <mail-ID> --body '<p><b>Received</b>. I will follow up later.</p>'

# Reply while adding recipients/CC (draft)
lark-cli mail +reply --message-id <mail-ID> --body '<p>Handled</p>' --to lead@example.com --cc colleague@example.com

# Insert inline images while replying (recommended: use relative paths directly; they are resolved automatically)
lark-cli mail +reply --message-id <mail-ID> --body '<p>See the image: <img src="./logo.png" /></p>'

# Plain-text reply (use only when the content is very simple)
lark-cli mail +reply --message-id <mail-ID> --body 'Got it, thank you!'

# Specify the sender address
lark-cli mail +reply --message-id <mail-ID> --body 'Got it' --from me@example.com

# Confirm sending the reply (use after the user explicitly confirms)
lark-cli mail +reply --message-id <mail-ID> --body '<p>Got it, thank you!</p>' --confirm-send

# Dry Run (print the request only, do not execute)
lark-cli mail +reply --message-id <mail-ID> --body '<p>Test</p>' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--message-id <id>` | Yes | ID of the mail to reply to |
| `--body <text>` | Yes | Reply body. HTML is recommended for formatting; plain text is also supported. HTML is auto-detected from the reply body and the original mail body. `--plain-text` forces plain text mode. Relative paths in `<img src="./local.png" />` are automatically resolved as inline images (only relative paths are supported, not absolute paths) |
| `--from <email>` | No | Sender email address (EML From header). When sending from an alias (send_as), set it to the alias address and specify the owning mailbox with `--mailbox`. Defaults to the primary mail address |
| `--mailbox <email>` | No | Email address of the mailbox the draft belongs to (falls back to `--from`, then `me`). Use when the sender (`--from`) differs from the mailbox. Query available mailboxes with `accessible_mailboxes` |
| `--to <emails>` | No | Additional recipients, comma-separated (added to the original sender) |
| `--cc <emails>` | No | CC emails, comma-separated |
| `--bcc <emails>` | No | BCC emails, comma-separated |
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

`--confirm-send` mode (sent successfully):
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

### Scenario 1: the user says "Write a reply draft" (create a mail draft only)
```bash
lark-cli mail +reply --message-id <mail-ID> --body '<p>Got it, thank you!</p>'
```
→ Receive the `draft_id` and tell the user the reply draft has been created. **Note: use `+reply`, not `+draft-create`**. That way the draft is automatically linked to the original mail subject, recipients, and thread headers.

### Scenario 2: the user says "Reply to this email saying it is handled" (sending required)
```bash
# Step 1: Create the reply draft
lark-cli mail +reply --message-id <mail-ID> --body '<p>Handled, thank you.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The reply draft has been created: reply to alice@example.com, content 'Handled, thank you.' Shall I send it?"

# Step 3: Send once the user confirms
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### Scenario 3: the user says "Reply to this email at 3 PM saying it is handled" (scheduled send)
```bash
# Step 1: Create the reply draft
lark-cli mail +reply --message-id <mail-ID> --body '<p>Handled, thank you.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The reply draft has been created: reply to alice@example.com, content 'Handled, thank you.' scheduled to send at <target time>. Shall I proceed?"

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

### Thread maintenance

This shortcut sends via raw EML, including the standard RFC 2822 thread headers:

```
In-Reply-To: <original-mail-smtp_message_id>
References:  <original-mail-references + smtp_message_id>
```

If the original mail has a `thread_id`, it is passed along on send so the reply is grouped into the same thread.

### Recipients and quoting

- By default, replies go to the original sender (`head_from`)
- `--to` adds to the default recipient
- The quote block (plain text or HTML) is appended automatically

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

## Editing reply drafts

The body of a mail draft created by `+reply` contains a quoted area (quote block of the original mail). To edit the body of a reply draft, you **MUST use the `set_reply_body` op via `--patch-file`**; this op replaces only the user-written part and keeps the quoted area automatically. Pass only the new user-written content in value, not the quoted area.

```bash
# Edit the reply draft body (quoted area kept automatically)
cat > ./patch.json << 'EOF'
{ "ops": [{ "op": "set_reply_body", "value": "<p>Revised reply content</p>" }] }
EOF
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

If the user wants to modify the quoted area content or remove the quoted area, replace wholesale with `set_body`.

## Notes

- You must be logged in and have mail write/read permissions (`mail:user_mailbox.message:modify mail:user_mailbox.message:readonly mail:user_mailbox:readonly`). If a scope is missing, add it using the canonical template in `cli-skills/lark-shared/SKILL.md` §Agent-initiated authentication
- Mail IDs can be obtained from `lark-cli mail user_mailbox.messages list`
- `--bcc` applies only on the send path and is normally not visible to recipients

## Related commands

- `lark-cli mail user_mailbox.messages list` — List mail
- `lark-cli mail user_mailbox.messages get` — Read mail details
- `lark-cli mail +reply-all` — Reply all
- `lark-cli mail +forward` — Forward mail
