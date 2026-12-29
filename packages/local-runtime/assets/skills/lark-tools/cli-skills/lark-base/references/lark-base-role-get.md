# base +role-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
>
> **Prerequisite:** advanced permissions must be enabled on the base. If calling this API returns that advanced permissions are not enabled, see [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md) for the rules on enabling advanced permissions.

Gets the full configuration details (AdvPermBaseRole) of a specified role, including all settings such as table permissions, field permissions and record filters.

## Recommended command

```bash
lark-cli base +role-get \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |
| `--role-id <id>` | Yes | Role ID, in the format `rol` + 8 alphanumeric characters |
| `--format <fmt>` | No | Output format: json / pretty / table / csv / ndjson |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base |
| `role_id` | Yes | Role ID |

No Query parameters and no Request Body.

## API output parameter details

**Response `data` field (a JSON string; must be parsed twice):**

The complete AdvPermBaseRole object (for the structure see [role-config.md](role-config.md)):

| Field | Type | Description |
|------|------|------|
| `role_id` | string | Role ID |
| `role_name` | string | Role name |
| `role_type` | string | Role type |
| `base_rule_map` | map\<string, bool\> | Base-level permissions (copy/download) |
| `table_rule_map` | map\<string, TableRule\> | Table permission configuration |
| `dashboard_rule_map` | map\<string, DashboardRule\> | Dashboard permission configuration |
| `docx_rule_map` | map\<string, DocxRule\> | Document permission configuration |

## Return value

On success the command outputs the full role configuration JSON:

```json
{
  "ok": true,
  "data": {
    "role_id": "rolxxxxxx4",
    "role_name": "Finance reviewer",
    "role_type": "custom_role",
    "base_rule_map": {"copy": false, "download": false},
    "table_rule_map": {
      "Orders": {"perm": "edit", "record_rule": {...}, "field_rule": {...}},
      "Users": {"perm": "read_only"}
    }
  }
}
```

## Pitfalls

- ⚠️ **Difference from +role-list**: `+role-list` returns only a summary (role_id/name/type), while `+role-get` returns the full permission configuration
- ⚠️ **data is a JSON string**: the response `data` is of type string, so it must be parsed twice
- ⚠️ **When the role does not exist**: data is an empty string and no error is raised

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
