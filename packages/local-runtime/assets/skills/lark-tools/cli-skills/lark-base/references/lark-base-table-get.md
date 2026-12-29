# base +table-get

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Gets the combined information of a table: basic table information, all fields and all views.

## Recommended command

```bash
lark-cli base +table-get \
  --base-token app_xxx \
  --table-id tbl_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--base-token <token>` | Yes | Base Token |
| `--table-id <id_or_name>` | Yes | Table ID (an `id` must start with `tbl`) or table name |

## API input parameter details

**HTTP method and path:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id
```

- Internally the CLI also queries `/fields` and `/views` and outputs them combined.

## Return highlights

- Returns three sections of data: `table`, `fields`, `views`.
- Suited to learning the table structure first, then continuing with field or view operations.

## Pitfalls

- ⚠️ If an `id` is passed to `--table-id`, it must start with `tbl`; if not, first ask the user which table they mean, or check the table list with `+table-list` and then confirm.
- ⚠️ `--table-id` also supports a table name, but when names may be duplicated, prefer passing `tbl_xxx`.

## See also

- [lark-base-table.md](lark-base-table.md) — table index page
- [lark-base-field-list.md](lark-base-field-list.md) — list fields
- [lark-base-view-list.md](lark-base-view-list.md) — list views
