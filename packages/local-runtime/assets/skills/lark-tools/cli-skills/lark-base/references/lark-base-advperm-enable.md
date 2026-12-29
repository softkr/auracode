# base +advperm-enable

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Enables advanced permissions of the specified Base. Once enabled, advanced permission features such as custom roles can be used.

## Recommended command

```bash
# Enable advanced permissions
lark-cli base +advperm-enable \
  --base-token VwGh**************Mnod
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |

## API input parameter details

**HTTP method and path:**

```
PUT /open-apis/base/v3/bases/:base_token/advperm/enable?enable=true
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base, a 27-character alphanumeric string |

**Query parameters:**

| Parameter | Required | Type | Description |
|------|------|------|------|
| `enable` | Yes | bool | Fixed to `true`. Means enabling advanced permissions |

## API output parameter details

**Response：**

| Field | Type | Description |
|------|------|------|
| `code` | int32 | Error code, 0 means success |
| `message` | string | Error message |
| `data` | string | Empty on success |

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

1. Confirm `--base-token` with the user
2. Run the command
3. Confirm the enable succeeded when `code: 0` is returned

## Pitfalls

- ⚠️ **The operating user must be a Base administrator**: a permission error is returned for non-administrators
- ⚠️ **API path version**: this interface uses `base/v3`. The path must be taken from the original document; do not fill it in with WebSearch
- ⚠️ **The data field is a JSON string**: `data` in the response is of type string (not object), so double parsing is required
- ⚠️ **Roles can be managed only after enabling**: role operations such as `+role-create / +role-update / +role-delete` require advanced permissions to be enabled first

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
