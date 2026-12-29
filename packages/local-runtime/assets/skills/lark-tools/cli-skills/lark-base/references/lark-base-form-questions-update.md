# base +form-questions-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Updates questions (title, description, whether required) of a Base form/questionnaire in batch.

## Commands

```bash
# Update the title of one question
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","title":"What is your real name?"}]'

# Update several questions at once
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[
    {"id":"q_001","title":"Name (required)","required":true},
    {"id":"q_002","title":"Contact","required":false}
  ]'
  
# Update a question description (plain text)
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","description":"Please enter your real name"}]'
# Update a question description (with a link)
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","description":"For further explanation, see the [help document](https://example.com/help)"}]'  
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | Form ID |
| `--questions <json>` | Yes | JSON array of question updates, at most 10 (see the format below) |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## `--questions` format

Each question object MUST include `id`; pass the other fields as needed:

| Field | Required | Description |
|------|------|------|
| `id` | **Yes** | Question ID (field_id), cannot be changed |
| `title` | No | New question title |
| `description` | No | New question description (plain text or a Markdown link, e.g. `[text](https://example.com)`) |
| `required` | No | Whether required |
| `option_display_mode` | No | How options are displayed (valid only for `select`): `0`=dropdown, `1`=vertical (default), `2`=horizontal |

## Output format

Returns the updated question list:

```json
{
  "ok": true,
  "data": {
    "items": [
      {"id": "q_001", "title": "Name (required)", "required": true}
    ]
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. First get the existing questions and their `id` values with `+form-questions-list`
2. Build the update array including `id`
3. Run the command and report the update result

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
