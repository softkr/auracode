# base +form-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Lists all forms in a Base table. Pages automatically and returns the full result at once. Read-only; does not modify any data.

## Commands

```bash
# List all forms of the specified table
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id>

# Show as a table
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --format table

# Use the app identity (bot)
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --as bot
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--page-size <n>` | No | Page size per request, default 100, maximum 100 |
| `--format` | No | Output format: json (default)\| pretty \| table \| ndjson \| csv |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## Output format

Each form includes the following fields:

| Field | Description |
|------|------|
| `id` | Form ID (e.g. `vewX58te9D`) |
| `name` | Form name |
| `description` | Form description |

JSON output example (`--format json`, default):

```json
{
  "ok": true,
  "data": {
    "forms": [
      {"id": "vewX58te9D", "name": "User research questionnaire", "description": "..."},
      {"id": "form_yyyy",  "name": "Product feedback form",   "description": "..."}
    ],
    "total": 2
  }
}
```

## Tips

- `base_token` can be found in the Base URL (in the form `bascnXXXX`)
- `table_id` can be obtained with `lark-cli base app.tables list --app-token <token> --params '{"app_token":"<token>"}'`
- If there are no forms, `forms: []` is output

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
