# base +form-questions-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes questions from a Base form in batch. This is an **irreversible operation**; be sure to confirm before running it.

## Commands

```bash
# Delete one question
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001"]'

# Delete several questions in batch
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001","q_002","q_003"]'

# Preview (does not actually run)
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001"]' \
  --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | Form ID |
| `--question-ids <json>` | Yes | JSON array of question IDs to delete, at most 10, e.g. `'["q_001","q_002"]'` |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## Output format

```json
{
  "ok": true,
  "data": {
    "deleted": true,
    "question_ids": ["q_001", "q_002"]
  }
}
```

## Workflow

> [!CAUTION]
> This is a **high-risk write operation (deletion)** — before running it you MUST explicitly confirm with the user and tell them it cannot be undone.

1. First view the question list with `+form-questions-list` and confirm the `id` values to delete
2. Show the user the titles and IDs of the questions to be deleted and wait for explicit confirmation
3. Run the deletion and report the result

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
