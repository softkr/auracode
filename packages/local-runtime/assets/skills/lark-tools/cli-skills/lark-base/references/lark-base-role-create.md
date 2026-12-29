# base +role-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
> 
> **Prerequisite:** advanced permissions must be enabled on the base. If calling this API returns that advanced permissions are not enabled, see [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md) for the rules on enabling advanced permissions.

Creates a custom role in the specified Base. A complete AdvPermBaseRoleConfig must be passed as the role configuration.

## Recommended command

```bash
# Create a simple role (set only the name and type)
lark-cli base +role-create \
  --base-token VwGhb**************fMnod \
  --json '{"role_name":"Finance reviewer","role_type":"custom_role"}'

# Create a role and configure table permissions, field permissions and record filters
lark-cli base +role-create \
  --base-token VwGhb**************fMnod \
  --json '{"role_name":"Finance reviewer","role_type":"custom_role","base_rule_map":{"copy":false,"download":false},"table_rule_map":{"Orders":{"perm":"edit","record_rule":{"record_operations":["add"],"edit_filter_rule_group":{"conjunction":"and","filter_rules":[{"conjunction":"and","filters":[{"field_name":"Department","operator":"is","filter_values":["Finance team"]}]}]},"other_record_all_read":true},"field_rule":{"field_perm_mode":"specify","field_perms":{"Amount":"edit","Notes":"read","Password":"no_perm"}}},"Users":{"perm":"read_only"}},"dashboard_rule_map":{"Sales dashboard":{"perm":"read_only"}}}'
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |
| `--json <body>` | Yes | AdvPermBaseRoleConfig JSON, containing the role name, type and permission configuration |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/roles
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base, a 27-character alphanumeric string |

**Request Body（JSON — AdvPermBaseRoleConfig）：**

> For the complete permission configuration structure see [role-config.md](role-config.md)

## API output parameter details

**Response：**

| Field | Type | Description |
|------|------|------|
| `code` | int32 | Error code, 0 means success |
| `message` | string | Error message |
| `data` | string | Empty on successful creation |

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


1. Confirm `--base-token` and the role configuration JSON with the user
2. Run the command
3. A returned `code: 0` means creation succeeded

## Pitfalls

- ⚠️ **role_type must be custom_role**: the create API supports only `custom_role`; passing any other value raises a business error
- ⚠️ **API path version**: this interface uses `base/v3`. The path must be taken from the original document; do not fill it in with WebSearch
- ⚠️ **The data field is a JSON string**: `data` in the response is of type string (not object), so double parsing is required
- ⚠️ **Filter fields**: `field_name`, `operator` and `filter_values` are passed by the client; `field_type`, `field_ui_type` and `reference_type` are filled in automatically by the server filterFiller
- ⚠️ **Prerequisite**: advanced permissions must already be enabled on the Base, and the operating user must be a Base administrator

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
