# base +table-create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Creates a table. Optionally goes on to create fields and views.

## Recommended command

```bash
lark-cli base +table-create \
  --base-token app_xxx \
  --name "Customer list"

lark-cli base +table-create \
  --base-token app_xxx \
  --name "Project management" \
  --fields '[{"name":"Project name","type":"text"}]' \
  --view '[{"name":"Default grid","type":"grid"}]' 
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--name <name>` | Yes | New table name |
| `--fields <json>` | No | Field JSON array |
| `--view <json>` | No | View JSON object or array |

## API input parameter details

**HTTP method and path:**

```
POST /open-apis/base/v3/bases/:base_token/tables
```

- If `--fields` is passed, the CLI goes on to call the field API.
- If `--view` is passed, the CLI goes on to call the view API.

## Return highlights

- Returns at least `table`.
- When `--fields` / `--view` are passed, `fields` / `views` are returned as well.

## Workflow


1. First pass only `--name` to create an empty table.
2. If the field or view parameters are complex, first trim them to the minimum required fields, then pass them as inline JSON.

## Pitfalls

- ⚠️ This is a write operation; you must confirm before running it.
- ⚠️ The CLI uses the first element of `--fields` to update the system default first column; only the following elements become new fields.
- ⚠️ Do not modify the same table in parallel, to avoid state races.

## See also

- [lark-base-table.md](lark-base-table.md) — table index page
- [lark-base-field-create.md](lark-base-field-create.md) — create fields
- [lark-base-view-create.md](lark-base-view-create.md) — create views
