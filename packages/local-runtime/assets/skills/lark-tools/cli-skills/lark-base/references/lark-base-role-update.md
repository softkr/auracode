# base +role-update

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
>
> **Prerequisite:** advanced permissions must be enabled on the base. If calling this API returns that advanced permissions are not enabled, see [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md) for the rules on enabling advanced permissions.

Updates the permission configuration of a specified role.

## Recommended command

```bash
# Change only the role name
lark-cli base +role-update \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4 \
  --json '{"role_name":"Senior reviewer","role_type":"custom_role"}'

# Change the permissions of one table (other tables are not affected)
lark-cli base +role-update \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4 \
  --json '{"role_name":"Finance reviewer","role_type":"custom_role","table_rule_map":{"Orders":{"perm":"read_only"}}}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |
| `--role-id <id>` | Yes | Role ID, in the format `rol` + 8 alphanumeric characters |
| `--json <body>` | Yes | Delta AdvPermBaseRoleConfig JSON containing only the fields to change |

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base |
| `role_id` | Yes | Role ID |

**Request Body (JSON — delta AdvPermBaseRoleConfig):**

> For the complete permission configuration structure see [role-config.md](role-config.md). **When updating, modify on top of the original configuration, and make the role configuration you pass as complete as possible**.

## API output parameter details

**Response：**

| Field | Type | Description |
|------|------|------|
| `code` | int32 | Error code, 0 means success |
| `message` | string | Error message |
| `data` | string | Empty on successful update |

## Return value

On success, the command outputs JSON:

```json
{
  "ok": true,
  "data": {
    "success": true
  }
}
```

## Workflow

> [!CAUTION]
> This is a **high-risk write operation**. You MUST confirm with the user before running it, and the `--yes` flag is required.

1. It is recommended to get the current configuration with `+role-get` first and confirm the scope of the change
2. Confirm `--base-token`, `--role-id` and the change JSON with the user; you may highlight the parts that change
3. Run the command
4. Confirm that `code: 0` is returned

## Pitfalls

- ⚠️ **Delta Merge semantics**: pass only the fields to change; anything not passed stays as it is. For example, passing only the perm of one table in `table_rule_map` does not affect other tables
- ⚠️ **role_name and role_type are required**: you MUST pass the current values even if you are not changing them
- ⚠️ **body must not be nil**: a PUT request must pass a body, otherwise the server returns an error

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
