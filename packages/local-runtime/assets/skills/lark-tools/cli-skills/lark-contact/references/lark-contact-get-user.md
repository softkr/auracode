
# contact +get-user (get user information)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

The shortcut corresponding to this skill: `lark-cli contact +get-user`.

Two modes are supported:

1. **Without `--user-id`**: get the current user's own information (underlying `GET /open-apis/authen/v1/user_info`)
2. **With `--user-id`**: get information about the specified user (underlying `GET /open-apis/contact/v3/users/{user_id}`, default `user_id_type=open_id`)

## Commands

```bash
# Mode 1: get the current user
lark-cli contact +get-user

# Mode 2: get a specified user (default user_id_type=open_id)
lark-cli contact +get-user --user-id ou_xxx

# Specify user_id_type
lark-cli contact +get-user --user-id 4g3f... --user-id-type user_id

# Table output (default JSON)
lark-cli contact +get-user --user-id ou_xxx --table
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--user-id <id>` | No | User ID; if not passed, the current user is retrieved |
| `--user-id-type <type>` | No | `open_id` (default) / `union_id` / `user_id` |
| `--table` | No | Table output (default JSON) |

## Common errors (41050)

If the response says there is no permission (common error code `41050`), it is usually caused by the **organization structure visibility range** restriction:

- It is recommended to ask an administrator to adjust the current user's organization structure visibility range
- Or call the contacts API with app identity (tenant_access_token) instead

## See also

- [lark-contact-search-user](lark-contact-search-user.md) — search for the open_id first, then get
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
