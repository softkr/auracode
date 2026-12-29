
# contact +search-user (search employees)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Search for employees by keyword (name/email/mobile number, etc.); results are usually sorted by closeness.

The shortcut corresponding to this skill: `lark-cli contact +search-user` (underlying call: `GET /open-apis/search/v1/user`).

## Commands

```bash
# Search employees (table output by default)
lark-cli contact +search-user --query "Alice"

# Pagination (get the next page)
lark-cli contact +search-user --query "Alice" --page-size 50 --page-token <PAGE_TOKEN>

# Human-readable output
lark-cli contact +search-user --query "Alice" --format pretty
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--query <text>` | Yes | Search keyword |
| `--page-size <n>` | No | Page size (default 20, max 200) |
| `--page-token <token>` | No | Page token (request the next page) |
| `--format` | No | Output format: json (default) \| pretty |

## Common usage (for AI)

- The default output is JSON, which can be parsed directly to get the user's `open_id`. Use `--format pretty` for human-readable output.
- If the result has `has_more=true`, keep passing `page_token` to page through; do not blindly increase `page_size`.

## See also

- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
