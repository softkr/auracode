# base +role-list

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
>
> **Prerequisite:** advanced permissions must be enabled on the base. If calling this API returns that advanced permissions are not enabled, see [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md) for the rules on enabling advanced permissions..

Gets a summary list of all roles (including system roles and custom roles) in the specified Base, returning role_id / role_name / role_type.

## Recommended command

```bash
lark-cli base +role-list --base-token VwGhb**************fMnod
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |
| `--format <fmt>` | No | Output format: json / pretty / table / csv / ndjson |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/roles
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base |

No Query parameters and no Request Body.

## API output parameter details

**Response `data` field (a JSON string; must be parsed twice):**

| Field | Type | Description |
|------|------|------|
| `base_roles` | []string | Array of AIBaseRoleRef JSON strings |
| `total` | int32 | Total number of roles |

**AIBaseRoleRef structure:**

| Field | Type | Description |
|------|------|------|
| `role_id` | string | Role ID, e.g. `rolxxxxxx1` |
| `role_name` | string | Role name |
| `role_type` | string | Role type: `editor` / `reader` / `custom_role` |

## Return value

On success, the command outputs JSON:

```json
{
  "ok": true,
  "data": {
    "base_roles": [
      "{\"role_id\":\"rolxxxxxx1\",\"role_name\":\"Technical administrator\",\"role_type\":\"custom_role\"}",
      "{\"role_id\":\"rolxxxxxx2\",\"role_name\":\"编辑者\",\"role_type\":\"editor\"}"
    ],
    "total": 4
  }
}
```

## Pitfalls

- ⚠️ **data is a JSON string**: the response `data` is of type string, and each element of the inner `base_roles` array is also a JSON string, so multiple levels of parsing are needed
- ⚠️ **Returns summary information**: this API returns only role_id / role_name / role_type, not the full permission configuration. Get the full configuration with `+role-get`
- ⚠️ **Includes system roles**: the result includes the two system roles editor / reader

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
