# base +form-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a new form in a Base table.

## ⚠️ Cautions

- **Table choice**: before creating a questionnaire, first consider: is this a new business domain? If so, it is recommended to create a new table with `+table-create` first
- **Naming consistency**: the questionnaire name should relate to the purpose of the table; avoid creating unrelated questionnaires in a generic table (e.g. "Collection table")

## Commands

```bash
# Create a form (required parameters only)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "User research questionnaire"

# Attach a description on creation (plain text)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "User research questionnaire" \
  --description "2024 user satisfaction survey"

# Attach a description on creation (with a link)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "User research questionnaire" \
  --description "2024 survey, [see details](https://example.com)"

# Use the app identity (bot)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "User research questionnaire" \
  --as bot
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--name <name>` | Yes | Form name |
| `--description <string>` | No | Form description (plain text or a Markdown link, e.g. `[text](https://example.com)`) |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## Output format

| Field | Description |
|------|------|
| `id` | ID of the newly created form |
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

## Workflow

> [!CAUTION]
> This is a **write operation** — you must confirm with the user before running it.

1. Confirm the target `app_token` and `table_id`
2. Confirm the form name and description
3. Run the command
4. Report the returned `form_id`, which can then be used to add questions (`+form-questions-create`)

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
