# mail +draft-create

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Create a brand-new mail draft from scratch. Suited to cases where the recipients, subject, and body are known.

Do not use this command for replies or forwards. Use the dedicated shortcuts for replies and forwards (they also only create a mail draft by default and do not send).

To modify an existing draft, use `lark-cli mail +draft-edit` instead of this command.

## Safety constraints

This command creates a mail draft — it does **not send** mail. The user can preview, edit, or delete the draft in the Lark Mail UI and then send it. Therefore:

- **Do not output the mail content as text and then ask for confirmation.** When the user asks to "draft"/"write" an email, call `+draft-create` directly to create a mail draft in the Lark mailbox.
- **If no recipient was specified, omit `--to`** — the draft is created without recipients, and the user can add them later.
- **Confirm only when the user request is truly ambiguous** (e.g. the content can be interpreted in several ways).
- **Sending** a mail draft is a separate operation and requires explicit user confirmation.

## Commands

```bash
# Create an HTML mail draft (recommended)
lark-cli mail +draft-create --to alice@example.com --subject 'weekly report' \
  --body '<p>Progress this week:</p><ul><li>Module A done</li></ul>'

# HTML mail draft without recipients (the user can add them later)
lark-cli mail +draft-create --subject 'weekly report' --body '<p>Draft content</p>'

# HTML mail draft with attachments and inline images (recommended: use relative paths directly; they are resolved automatically)
lark-cli mail +draft-create --to alice@example.com --subject 'Preview image' --body '<p>See the attachment and the image: <img src="./logo.png" /></p>' --attach ./report.pdf

# Plain-text mail draft (use only when the content is very simple)
lark-cli mail +draft-create --to alice@example.com --subject 'Short notice' --body 'Got it, thank you'

# Dry Run (print the request only, do not execute)
lark-cli mail +draft-create --to alice@example.com --subject 'Test' --body 'test' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--to <emails>` | No | Full recipient list, comma-separated. Supports the `Alice <alice@example.com>` format. If omitted, the draft has no recipients (can be added later with `+draft-edit`) |
| `--subject <text>` | Yes | Mail draft subject |
| `--body <text>` | Yes | Mail body. HTML is recommended for formatting; plain text is also supported (auto-detected). `--plain-text` forces plain text mode. Relative paths in `<img src="./local.png" />` are automatically resolved as inline images (only relative paths are supported, not absolute paths) |
| `--from <email>` | No | Sender email address (EML From header). When sending from an alias (send_as), set it to the alias address and specify the owning mailbox with `--mailbox`. If omitted, the primary mail address is used |
| `--mailbox <email>` | No | Email address of the mailbox the draft belongs to (falls back to `--from`, then `me`). Use when the sender (`--from`) differs from the mailbox, such as sending from an alias or send_as address. Query available mailboxes with `accessible_mailboxes` |
| `--cc <emails>` | No | Full CC list, comma-separated |
| `--bcc <emails>` | No | Full BCC list, comma-separated |
| `--plain-text` | No | Force plain text mode (ignores HTML auto-detection). Cannot be used with `--inline` |
| `--attach <paths>` | No | Regular attachment file paths, comma-separated. Relative paths |
| `--inline <json>` | No | Advanced usage: specify the inline image CID mapping manually. Using `<img src="./path" />` directly in `--body` is recommended (resolved automatically). Use this parameter only when you need exact control over CID names. Format: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, referenced in the body with `<img src="cid:mycid">`. Cannot be used with `--plain-text` |
| `--signature-id <id>` | No | Signature ID. Appends the mailbox signature to the end of the body. Check available signatures with `mail +signature`. Cannot be used with `--plain-text` |
| `--format <mode>` | No | Output format: `json` (default) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | No | Print the request only, do not execute |

## Return value

On success:

```json
{
  "ok": true,
  "data": {
    "draft_id": "mail draft ID"
  }
}
```

## Typical scenarios

### Write a new mail → create a mail draft → preview → send

```bash
# 1. Create the mail draft
lark-cli mail +draft-create --to alice@example.com --subject 'Q1 report' --body 'Please check the attached report.' --attach ./q1-report.pdf --format json

# 2. Preview the draft in the Lark Mail UI, or fetch it via API:
lark-cli mail user_mailbox.drafts get --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'

# 3. Send the mail draft
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### Create an HTML mail draft with inline images

> **Recommended approach:** use `<img src="./logo.png" />` (relative path) directly in the `--body` HTML, and the system automatically creates the inline MIME part and replaces it with a `cid:` reference. Only relative paths (e.g. `./logo.png`) are supported; absolute paths (e.g. `/tmp/logo.png`) are not.

```bash
# Recommended: use relative paths directly; they are resolved as inline images automatically
lark-cli mail +draft-create \
  --to alice@example.com \
  --subject 'Newsletter' \
  --body '<h1>Hello</h1><img src="./banner.png" />'

# Advanced usage: specify the CID manually (a CID is a unique identifier; any random hex string works)
lark-cli mail +draft-create \
  --to alice@example.com \
  --subject 'Newsletter' \
  --body '<h1>Hello</h1><img src="cid:c7d8e9f0a1b2c3d4e5f6">' \
  --inline '[{"cid":"c7d8e9f0a1b2c3d4e5f6","file_path":"./banner.png"}]'
```

## Related commands

- `lark-cli mail +draft-edit` — Edit an existing mail draft
- `lark-cli mail user_mailbox.drafts send` — Send an existing mail draft
- `lark-cli mail user_mailbox.drafts get` — Get mail draft content
- `lark-cli mail +reply` / `+reply-all` / `+forward` — Create a reply/forward mail draft (default), or add `--confirm-send` to send
