# mail +send

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Sends a new mail. Supported:
- Plain text or HTML body
- CC/BCC
- Local file attachments (`--attach`)
- Inline images (`--inline`; the CID can be any string)

Shortcut for this skill: `lark-cli mail +send`.

## CRITICAL — Send workflow (MUST follow)

By default this command **only saves a mail draft** and does not send mail. When sending is needed you **MUST** follow these steps:

**Step 1** — Create a mail draft (without `--confirm-send`):
```bash
lark-cli mail +send --to <recipient> --subject '<subject>' --body '<body>'
```
→ returns `draft_id`

**Step 2** — Show the user a mail summary (recipients, subject, body preview) and ask them to confirm sending

**Step 3** — Once the user explicitly agrees, send that draft:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id returned in Step 1>"}'
```

**Skipping Step 1 and using `--confirm-send` directly is forbidden. Executing Step 3 without the user's explicit consent is also forbidden.**

## Commands

```bash
# Save to drafts (default behavior, not sent) — HTML format recommended
lark-cli mail +send --to alice@example.com --subject 'weekly report' \
  --body '<p>Progress this week:</p><ul><li>Module A done</li><li>3 bugs fixed</li></ul>'

# Save to drafts and add CC
lark-cli mail +send --to alice@example.com --cc bob@example.com --subject 'Status update' --body '<b>Done</b>'

# Confirm sending (use only after the user explicitly confirms)
lark-cli mail +send --to alice@example.com --subject 'weekly report' \
  --body '<p>This week the progress is as follows...</p>' --confirm-send

# Save a mail draft with attachments
lark-cli mail +send --to alice@example.com --subject 'Please review' --body '<p>Please check the attachments</p>' --attach ./report.pdf,./logs.zip

# Save a mail draft with inline images (recommended: use relative paths as is; they are resolved automatically)
lark-cli mail +send --to alice@example.com --subject 'Preview image' --body '<img src="./logo.png" />'

# Plain-text mail (use only when the content is very simple)
lark-cli mail +send --to alice@example.com --subject 'Confirmation' --body 'Received, thank you'

# Dry Run (print the request only, do not execute)
lark-cli mail +send --to alice@example.com --subject 'Test' --body '<p>test</p>' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--to <emails>` | Yes | Recipient emails, comma-separated |
| `--subject <text>` | Yes | Mail subject |
| `--body <text>` | Yes | Mail body. HTML is recommended for formatting; plain text is also supported (auto-detected). `--plain-text` forces plain text mode. Relative paths in `<img src="./local.png" />` are automatically resolved as inline images (only relative paths are supported, not absolute paths) |
| `--from <email>` | No | Sender email address (EML From header). When sending from an alias (send_as), set it to the alias address and specify the owning mailbox with `--mailbox`. Defaults to the primary mail address |
| `--mailbox <email>` | No | Email address of the mailbox the draft belongs to (falls back to `--from`, then `me`). Use when the sender (`--from`) differs from the mailbox. Query available mailboxes with `accessible_mailboxes` |
| `--cc <emails>` | No | CC emails, comma-separated |
| `--bcc <emails>` | No | BCC emails, comma-separated |
| `--plain-text` | No | Force plain text mode (ignores HTML auto-detection). Cannot be used with `--inline` |
| `--attach <paths>` | No | Attachment file paths, comma-separated. Relative paths |
| `--inline <json>` | No | Advanced usage: specify the inline image CID mapping manually. Using `<img src="./path" />` directly in `--body` is recommended (resolved automatically). Use this parameter only when you need exact control over CID names. Format: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, referenced in the body with `<img src="cid:mycid">`. Cannot be used with `--plain-text` |
| `--signature-id <id>` | No | Signature ID. Appends the mailbox signature to the end of the body. Check available signatures with `mail +signature`. Cannot be used with `--plain-text` |
| `--confirm-send` | No | Confirm sending the mail (by default only saved to drafts). Use only after the user explicitly confirms the recipients and content |
| `--send-time <timestamp>` | No | Scheduled send time, a Unix timestamp (seconds). Must be at least the current time + 5 minutes. Use with `--confirm-send` to schedule the mail |
| `--dry-run` | No | Print the request only, do not execute |

## Return value

**Draft mode (default):**

```json
{
  "ok": true,
  "data": {
    "draft_id": "mail draft ID",
    "tip": "draft saved. To send: lark-cli mail user_mailbox.drafts send --params '{...}'"
  }
}
```

**Send mode (`--confirm-send`):**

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

### Scenario 1: the user says "Write an email to Alice" (create a mail draft only)
```bash
lark-cli mail +send --to alice@example.com --subject 'weekly report' --body '<p>This week the progress is as follows...</p>'
```
→ When a `draft_id` is returned, tell the user the mail draft has been created and can be previewed and edited in the Lark Mail UI.

### Scenario 2: the user says "Email Alice that I received it" (sending required)
```bash
# Step 1: Create the mail draft
lark-cli mail +send --to alice@example.com --subject 'Receipt confirmation' --body '<p>Received, thank you!</p>'
# → returns draft_id

# Step 2: Confirm with the user "The mail draft has been created: recipient alice@example.com, subject 'Receipt confirmation'. Shall I send it?"

# Step 3: Send once the user confirms
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### Scenario 3: the user says "Send Alice the weekly report email at 3 PM" (scheduled send)
```bash
# Step 1: Create the mail draft (scheduled sends also go through the draft flow)
lark-cli mail +send --to alice@example.com --subject 'weekly report' --body '<p>This week the progress is as follows...</p>'
# → returns draft_id

# Step 2: Confirm with the user "The mail draft has been created: recipient alice@example.com, subject 'weekly report', scheduled to send at <target time>. Shall I proceed?"

# Step 3: Once the user confirms, schedule the send (send_time is a Unix timestamp, at least the current time + 5 minutes)
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}' --data '{"send_time":"<unix_timestamp>"}'
```

### Scenario 4: the user says "Wait, don't send that email yet" (cancel the scheduled send)
```bash
# Cancel the scheduled send (after cancellation the mail reverts to a mail draft)
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```
→ On successful cancellation the mail returns to draft state, and the user can edit it again or send it later.

## Post-send follow-up

### Immediate send (no `--send-time`)

Once the mail is sent successfully (`message_id` received), you **MUST** call `send_status` to query delivery status:

```bash
lark-cli mail user_mailbox.messages send_status --params '{"user_mailbox_id":"me","message_id":"<message_id returned on send>"}'
```

Status codes: 1=delivering, 2=delivery failed, retrying, 3=bounced, 4=delivered, 5=pending approval, 6=approval rejected. Briefly report each recipient's delivery result to the user, and highlight any abnormal status.

### Scheduled send (`--send-time` specified)

A scheduled send does not produce a `message_id` immediately, so after scheduling succeeds `send_status` returns a "pending send" status. **Querying right after scheduling is not recommended**. You can query delivery status after the scheduled send time.

To cancel a scheduled send, call the cancel API before the scheduled time:

```bash
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

**After cancellation the mail reverts to a mail draft**, which you can keep editing or send again later.

## Implementation notes

- The EML builder creates the full MIME mail, which is base64url-encoded and sent.
- `--attach` adds files as regular attachments. Relative paths.
- `--inline` takes a JSON array; each item must provide `cid` (a unique identifier; any random hex string works) and `file_path` (relative path), and is embedded in the mail as an inline part.

## Related commands

- `lark-cli mail +reply` — Reply to mail
- `lark-cli mail +reply-all` — Reply all
- `lark-cli mail +forward` — Forward mail
- `lark-cli mail user_mailbox.messages list` — List mail
