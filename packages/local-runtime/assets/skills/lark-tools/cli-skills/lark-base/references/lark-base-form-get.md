# base +form-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets the details of a specified form in a Base table. Read-only; does not modify any data.

## Commands

```bash
# Get form details
lark-cli base +form-get \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# Show in pretty format
lark-cli base +form-get \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --format pretty

# Use the app identity (bot)
lark-cli base +form-get \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --as bot
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | Form ID |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## Output format

| Field | Description |
|------|------|
| `id` | Form ID |
| `name` | Form name |
| `description` | Form description |

```json
{
  "ok": true,
  "data": {
    "id": "vewX58te9D",
    "name": "User research questionnaire",
    "description": "2024 user satisfaction survey"
  }
}
```

## Tips

- `form_id` can be obtained with `lark-cli base +form-list --base-token <token> --table-id <id>`

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
