# mail +forward

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Forwards the specified mail and handles the following automatically:
- Subject prefix `Fwd: ` (not duplicated if already present)
- Automatically appends the standard “Forwarded message” block (From/Date/Subject/To + original text)
- Supports plain text and HTML forwarding

> **Draft by default**: `+forward` saves a mail draft by default and does not send immediately. To send immediately, add the `--confirm-send` parameter (use only after the user explicitly confirms).

Shortcut for this skill: `lark-cli mail +forward`.

## CRITICAL — Send workflow (MUST follow)

By default this command **only saves a mail draft** and does not send mail. Forwarding sends the original mail content to new recipients, so when sending is needed you **MUST** follow these steps:

**Step 1** — Create the forward draft (without `--confirm-send`):
```bash
lark-cli mail +forward --message-id <mail-ID> --to <recipient>
```
→ returns `draft_id`

**Step 2** — Show the user a forward summary (mail being forwarded, recipients, added note) and ask them to confirm sending

**Step 3** — Once the user explicitly agrees, send that draft:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id returned in Step 1>"}'
```

**Skipping Step 1 and using `--confirm-send` directly is forbidden. Executing Step 3 without the user's explicit consent is also forbidden.**

## Commands

```bash
# Forward mail (draft by default) — HTML recommended
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com --body '<p>FYI, please see the original mail below.</p>'

# Forward with an added note + CC (draft)
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com --cc bob@example.com --body '<b>For your reference</b>'

# Insert inline images while forwarding (recommended: use relative paths directly; they are resolved automatically)
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com --body '<p>See the image: <img src="./logo.png" /></p>'

# Plain-text forward (use only when the content is very simple)
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com

# Confirm send (use only after the user explicitly confirms)
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com --confirm-send

# Dry Run (print the request only, do not send)
lark-cli mail +forward --message-id <mail-ID> --to alice@example.com --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--message-id <id>` | Yes | ID of the mail to forward |
| `--to <emails>` | Yes | Recipient emails, comma-separated |
| `--body <text>` | No | Note to add when forwarding. HTML is recommended for formatting; plain text is also supported. HTML is auto-detected from the forward body and the original mail body. `--plain-text` forces plain text mode. Relative paths in `<img src="./local.png" />` are automatically resolved as inline images (only relative paths are supported, not absolute paths) |
| `--from <email>` | No | Sender email address (EML From header). When sending from an alias (send_as), set it to the alias address and specify the owning mailbox with `--mailbox`. Defaults to the primary mail address |
| `--mailbox <email>` | No | Email address of the mailbox the draft belongs to (falls back to `--from`, then `me`). Use when the sender (`--from`) differs from the mailbox. Query available mailboxes with `accessible_mailboxes` |
| `--cc <emails>` | No | CC emails, comma-separated |
| `--bcc <emails>` | No | BCC emails, comma-separated |
| `--plain-text` | No | Force plain text mode (ignores all HTML auto-detection). Cannot be used with `--inline` |
| `--attach <paths>` | No | Attachment file paths, comma-separated, added after the original mail attachments. Relative paths |
| `--inline <json>` | No | Advanced usage: specify the inline image CID mapping manually. Using `<img src="./path" />` directly in `--body` is recommended (resolved automatically). Use this parameter only when you need exact control over CID names. Format: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, referenced in the body with `<img src="cid:mycid">`. Cannot be used with `--plain-text` |
| `--signature-id <id>` | No | Signature ID. Inserts the mailbox signature between the forward body and the quote block. Check available signatures with `mail +signature`. Cannot be used with `--plain-text` |
| `--confirm-send` | No | Confirm sending the forward (by default only a draft is saved). Use only after the user explicitly confirms |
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

### Scenario 1: the user says "Forward this email to Bob" (create a mail draft only)
```bash
lark-cli mail +forward --message-id <mail-ID> --to bob@example.com --body '<p>FYI</p>'
```
→ Receive the `draft_id` and tell the user the forward draft has been created.

### Scenario 2: the user says "Forward it to Bob and send it" (sending required)
```bash
# Step 1: Create the forward draft
lark-cli mail +forward --message-id <mail-ID> --to bob@example.com --body '<p>FYI, please take a look.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The forward draft has been created: recipient bob@example.com. Shall I send it?"

# Step 3: Send once the user confirms
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### Scenario 3: the user says "Forward it to Bob at 3 PM" (scheduled send)
```bash
# Step 1: Create the forward draft
lark-cli mail +forward --message-id <mail-ID> --to bob@example.com --body '<p>FYI, please take a look.</p>'
# → returns draft_id

# Step 2: Confirm with the user "The forward draft has been created: recipient bob@example.com, scheduled to send at <target time>. Shall I proceed?"

# Step 3: Once the user confirms, schedule the send (send_time is a Unix timestamp, at least the current time + 5 minutes)
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}' --data '{"send_time":"<unix_timestamp>"}'
```

### Scenario 4: the user says "Wait, don't forward it yet" (cancel the scheduled send)
```bash
# Cancel the scheduled send (after cancellation the mail reverts to a mail draft)
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```
→ On successful cancellation the mail returns to draft state, and the user can edit it again or send it later.

## Forwarding a whole thread

`+forward` operates on a single mail (`--message-id`), but to forward a whole thread you should forward **the last message in the thread**, because mail clients nest the full reply chain in the latest mail. Typical flow:

```bash
# 1. Find the thread with +triage or +thread
lark-cli mail +thread --thread-id <THREAD_ID> --html=false --format json

# 2. Get the message_id of the last message
#    messages are in ascending time order; last = messages[-1].message_id

# 3. Forward that message
lark-cli mail +forward --message-id <last message_id> --to recipient@example.com --body 'Please take a look'
```

## Implementation notes

- The original mail is fetched automatically and then the forward content is built.
- In plain text mode, a standard forward header block is generated and the original text is appended.
- In HTML mode, a structured forward block is generated and the original HTML body is preserved as much as possible.

## Post-send follow-up

After the forward is sent successfully:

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

## Editing forward drafts

The body of a mail draft created by `+forward` contains a quoted area (quote block of the original mail). To edit the body of a forward draft, you **MUST use the `set_reply_body` op via `--patch-file`**; this op replaces only the user-written part and keeps the quoted area automatically. Pass only the new user-written content in value, not the quoted area.

```bash
# Edit the forward draft body (quoted area kept automatically)
cat > ./patch.json << 'EOF'
{ "ops": [{ "op": "set_reply_body", "value": "<p>Revised forward note</p>" }] }
EOF
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

If the user wants to modify the quoted area content or remove the quoted area, replace wholesale with `set_body`.

## Related commands

- `lark-cli mail +send` — Send a new mail
- `lark-cli mail +reply` — Reply to mail
- `lark-cli mail user_mailbox.messages get` — View mail details
