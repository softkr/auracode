# mail +signature

> **Prerequisite:** First read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters, and safety rules.

Query the mailbox signature list or details. Returns signature type, default usage, content preview, etc. Template variables in TENANT (corporate) signatures are automatically replaced with actual values.

Shortcut for this skill: `lark-cli mail +signature`.

## Commands

```bash
# List all signatures
lark-cli mail +signature

# View details of a specific signature (rendered content preview, template variable values, image information)
lark-cli mail +signature --detail <signature_id>

# Specify the mailbox
lark-cli mail +signature --from shared@example.com
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--from <email>` | No | Mail address (default `me`) |
| `--detail <id>` | No | Signature ID, view details. If omitted, lists all signatures |

## Return value

**List mode:**

```json
{
  "ok": true,
  "data": {
    "signatures": [
      {
        "id": "<signatureID>",
        "name": "Personal signature",
        "type": "USER",
        "content_preview": "This is my signature content [image] hyperlink haha"
      },
      {
        "id": "<signatureID>",
        "name": "Corporate signature",
        "type": "TENANT",
        "is_send_default": true,
        "is_reply_default": true,
        "content_preview": "Corporate signature Name: Alice Department: Development team"
      }
    ]
  }
}
```

**Detail mode (`--detail`):**

```json
{
  "ok": true,
  "data": {
    "id": "<signatureID>",
    "name": "Corporate signature",
    "type": "TENANT",
    "is_send_default": true,
    "is_reply_default": true,
    "images": [
      {"cid": "76CEB29E-...", "file_key": "121011...", "image_name": "image.png"}
    ],
    "template_vars": {"B-NAME": "Alice", "B-DEPARTMENT": "Development team"},
    "content_preview": "Corporate signature Name: Alice Department: Development team"
  }
}
```

## Field descriptions

| Field | Description |
|------|------|
| `type` | `USER` (user signature, editable) or `TENANT` (corporate signature, controlled by an administrator template) |
| `is_send_default` | Whether it is the default signature for new mail |
| `is_reply_default` | Whether it is the default signature for replies/forwards |
| `images` | Signature inline image metadata (detail mode only) |
| `template_vars` | Substituted template variable values of a TENANT signature (detail mode only) |
| `content_preview` | Plain text preview of the signature content (`<img>` shown as `[image]`, up to 200 characters) |

## Using with compose shortcuts

After getting a signature ID, you can attach the signature when sending/replying/forwarding:

```bash
# List signatures to get the ID
lark-cli mail +signature

# Attach a signature when sending mail
lark-cli mail +send --to alice@example.com --subject 'Hello' --body '<p>Content</p>' --signature-id <signatureID>
```
