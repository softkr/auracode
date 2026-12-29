# base +role-delete

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.
>
> **Prerequisite:** advanced permissions must be enabled on the base. If calling this API returns that advanced permissions are not enabled, see [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md) for the rules on enabling advanced permissions.

Deletes the specified custom role. System roles (editor / reader) cannot be deleted.

## Recommended command

```bash
lark-cli base +role-delete \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token, a 27-character alphanumeric string |
| `--role-id <id>` | Yes | Role ID, in the format `rol` + 8 alphanumeric characters |

## API input parameter details

**HTTP method and path:**

```
DELETE /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path parameters:**

| Parameter | Required | Description |
|------|------|------|
| `base_token` | Yes | Unique identifier of the Base |
| `role_id` | Yes | Role ID |

No Query parameters and no Request Body.

## API output parameter details

**Response：**

| Field | Type | Description |
|------|------|------|
| `code` | int32 | Error code, 0 means success |
| `message` | string | Error message |
| `data` | string | Empty on successful deletion |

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
> This is a **high-risk irreversible operation**. It cannot be recovered after deletion, so you MUST get a second confirmation from the user before running it.

1. It is recommended to confirm that the role exists with `+role-list` first
2. Confirm `--base-token` and `--role-id` with the user
3. Run the command
4. Confirm that `code: 0` is returned

## Pitfalls

- ⚠️ **Only custom roles can be deleted**: system roles (editor / reader) cannot be deleted and raise a business error
- ⚠️ **Irreversible operation**: after deletion, the role and its associated member configuration cannot be recovered
- ⚠️ **Source of role_id**: obtainable with `+role-list`; the format is `rol` + 8 alphanumeric characters

## See also

- [lark-base](../SKILL.md) — all Base commands
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
