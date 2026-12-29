# base +base-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Reads the details of one Base.

## Recommended command

```bash
lark-cli base +base-get \
  --base-token app_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token
```

## Return highlights

- Returns `base`, which usually includes information such as `base_token / name / url`.

## Pitfalls

- ⚠️ First check that the value you pass is a `base_token`, not a `workspace_token`.
- ⚠️ If the original input came from `/wiki/...`, do not use `wiki_token` directly as `--base-token`. If you get `param baseToken is invalid` / `base_token invalid`, first get `node.obj_token` with `lark-cli wiki spaces get_node`, then retry `+base-get`.

## See also

- [lark-base-workspace.md](lark-base-workspace.md) — base index page
