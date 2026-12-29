# base +form-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates the name or description of a specified form in a Base table.

## Commands

```bash
# Update the form name
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --name "New form name"

# Update the description (plain text)
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --description "New description content"

# Update the description (with a link)
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --description "New description, [learn more](https://example.com)"

# Update the name and description together
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --name "New form name" \
  --description "New description content"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | Form ID |
| `--name <name>` | No | New form name |
| `--description <string>` | No | New form description (plain text or a Markdown link, e.g. `[text](https://example.com)`) |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

> Pass at least one of `--name` and `--description`; otherwise nothing actually changes.

## Output format

Returns the updated form information:

```json
{
  "ok": true,
  "data": {
    "id": "vewX58te9D",
    "name": "New form name",
    "description": "New description content"
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. Confirm the `form_id` (obtainable with `+form-list`)
2. Confirm the fields to modify
3. Run the command and report the values after the update

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
