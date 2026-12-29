# base +form-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Deletes the specified form from a Base table. This is an **irreversible operation**; be sure to confirm before running it.

## Commands

```bash
# Delete a form
lark-cli base +form-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# Preview (does not actually run)
lark-cli base +form-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base App token (base_token) |
| `--table-id <id>` | Yes | Table ID |
| `--form-id <id>` | Yes | ID of the form to delete |
| `--as` | No | Identity: user (default)\| bot |
| `--dry-run` | No | Preview the API call without executing |

## Output format

```json
{
  "ok": true,
  "data": {
    "deleted": true,
    "form_id": "vewX58te9D"
  }
}
```

## Workflow

> [!CAUTION]
> This is a **high-risk write operation (deletion)** — before running it you MUST explicitly confirm with the user and tell them it cannot be undone.

1. First confirm that the target form exists with `+form-list` or `+form-get`
2. Show the user the name and ID of the form to be deleted and wait for explicit confirmation
3. Run the deletion
4. Report the deletion result

## Tips

- Before deleting, it is recommended to review the contents of the form with `+form-questions-list` to avoid deleting the wrong one
- `form_id` can be looked up with `+form-list`

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
