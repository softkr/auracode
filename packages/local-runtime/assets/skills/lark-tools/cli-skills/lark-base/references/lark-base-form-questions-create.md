# base +form-questions-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Adds questions to a Base form/questionnaire in batch.

## Commands

```bash
# Add one required text question
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"What is your name?","required":true}]'

# Add several questions (arranged in order)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[
    {"type":"text","title":"What is your name?","required":true},
    {"type":"text","title":"What is your contact information?","required":false}
  ]'

# Add a single-select question (with options)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"select","title":"Satisfaction rating","required":true,"multiple":false,"options":[{"name":"Very satisfied","hue":"Green"},{"name":"Satisfied","hue":"Blue"},{"name":"Neutral","hue":"Yellow"}]}]'

# Add a rating question
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"number","title":"Service rating","style":{"type":"rating","icon":"star","min":1,"max":5}}]'
  
# Add a question with a description (plain text)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"Your name","description":"Please enter your real name"}]'
# Add a question with a description (with a link)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"Feedback and suggestions","description":"For more details, see the [help document](https://example.com/help)"}]'  
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | Form ID |
| `--questions <json>` | Yes | JSON array of questions, at most 10 (see the format below) |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## `--questions` format

Each question object supports the following fields:

| Field                    | Required | Description |
|-----------------------|------|------|
| `title`               | **Yes** | Question title (field name) |
| `type`                | **Yes** | Question type: `text`, `number`, `select`, `datetime`, `user`, `attachment`, `location` |
| `description`         | No | Question description (plain text or a Markdown link, e.g. `[text](https://example.com)`) |
| `required`            | No | Whether required (true/false) |
| `option_display_mode` | No | How options are displayed (valid only for `select`): `0`=dropdown, `1`=vertical (default), `2`=horizontal |
| `multiple`            | No | Whether multi-select (valid for `select`/`user` types, bool) |
| `options`             | No | Option list (valid only for `select`): `[{"name":"Option1","hue":"Blue"}]`, allowed hue values: `Red`/`Orange`/`Yellow`/`Green`/`Blue`/`Purple`/`Gray` |
| `style`               | No | Field style settings (see the description below) |

### `style` field description

| Type | style structure | Description |
|------|------|------|
| `text` | `{"type":"plain"}` | Allowed type values: `plain` (plain text), `phone` (phone), `url` (link), `email` (email), `barcode` (barcode scan) |
| `number` | `{"type":"plain","precision":2}` | precision is the number of decimal places |
| `number` (rating) | `{"type":"rating","icon":"star","min":1,"max":5}` | Allowed icon values: `star`/`heart`/`thumbsup`/`fire`/`smile`/`lightning`/`flower`/`number` |
| `datetime` | `{"type":"plain","format":"yyyy/MM/dd"}` | Allowed format values: `yyyy/MM/dd`, `yyyy/MM/dd HH:mm`, `MM-dd`, `MM/dd/yyyy`, `dd/MM/yyyy` |

## Output format

Returns the list of questions created successfully:

```json
{
  "ok": true,
  "data": {
    "items": [
      {"id": "q_001", "title": "What is your name?", "required": true}
    ]
  }
}
```

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. First check the existing questions with `+form-questions-list`
2. Confirm the content of the questions to add
3. Run the command and report the IDs of the newly created questions

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
