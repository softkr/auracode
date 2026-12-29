# base +form-questions-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists all questions of a Base form/questionnaire. Read-only; does not modify any data.

## Commands

```bash
# List all questions of a form
lark-cli base +form-questions-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# Show as a table
lark-cli base +form-questions-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --format table

# Use the app identity (bot)
lark-cli base +form-questions-list \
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

Each question includes the following fields:

| Field | Description |
|------|------|
| `id` | Question ID (field_id of the table) |
| `title` | Question title |
| `description` | Question description |
| `required` | Whether required |

```json
{
  "ok": true,
  "data": {
    "questions": [
      {
        "id": "q_001",
        "title": "What is your name?",
        "description": "Please enter your real name",
        "required": true
      },
      {
        "id": "q_002",
        "title": "What is your contact information?",
        "description": "Mobile number or email",
        "required": false
      }
    ],
    "total": 2
  }
}
```

## Tips

- A question `id` is the same as `field_id` of the table
- The returned question list is already sorted in order

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
