# Complete examples of Lark Base usage scenarios (base)

This document provides complete examples based on `lark-cli base ...`, covering common combinations of the unified Shortcut and the current `base/v3` native API.

> **Back**: [SKILL.md](../SKILL.md) | **See also**: [shortcut field JSON spec](lark-base-shortcut-field-properties.md) · [shortcut record value spec](lark-base-shortcut-record-value.md)

---

## Scenario 1: Quickly create a table with the unified Shortcut

Suited to situations where the field structure is already clear and you want to finish creating the table in one go.

```bash
lark-cli base +table-create \
  --base-token bascnXXXXXXXX \
  --name "Customer management table" \
  --fields '[
    {"name":"Customer name","type":"text"},
    {"name":"Owner","type":"user","property":{"multiple":false}},
    {"name":"Contract date","type":"datetime"},
    {"name":"Status","type":"single_select","property":{"options":["In progress","Done"]}}
  ]'
```

---

## Scenario 2: Create a table with the native API, then check fields

Suited to situations where you need to observe the `base/v3` request parameters and response structure precisely. The native API uses the `base` service directly.

### Step 1: Create a table in an existing Base

```bash
lark-cli base tables create \
  --params '{"base_token":"bascnXXXXXXXX"}' \
  --data '{"name":"Customer management table"}'
```

### Step 2: List the fields

```bash
lark-cli base table.fields list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","limit":100}'
```

> Note: the current `base/v3` no longer uses the old `app_token` / `app.table.*` paths and has been unified to `base_token` + `tables` / `table.fields` / `table.records`.

---

## Scenario 3: Create, read and update a single record

### Add a record

```bash
lark-cli base table.records create \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX"}' \
  --data '{
    "Customer name":"ByteDance",
    "Owner":[{"id":"ou_xxx"}],
    "Status":"In progress"
  }'
```

### List records

```bash
lark-cli base table.records list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","limit":100}'
```

### Update a record

```bash
lark-cli base table.records patch \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","record_id":"recXXXXXXXX"}' \
  --data '{
    "Status":"Done"
  }'
```

### Delete a record

```bash
lark-cli base table.records delete \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","record_id":"recXXXXXXXX"}'
```

---

## Scenario 4: Set a view filter, then read records through the view

The current `base/v3` native spec has no separate `search` method. When you need a filtered query, the recommended way is to write the view filter first and then read records with `view_id`.

### Update view filter conditions

```bash
lark-cli base view.filter update \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","view_id":"vewXXXXXXXX"}' \
  --data '{
    "logic":"and",
    "conditions":[
      {
        "field_name":"Status",
        "operator":"is",
        "value":["In progress"]
      }
    ]
  }'
```

### Read records through the view

```bash
lark-cli base table.records list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","view_id":"vewXXXXXXXX","limit":100}'
```

---

## Scenario 5: When to prefer the Shortcut

- If you need to create a table in one go including fields and views, prefer `lark-cli base +table-create`
- If you need to upsert by business field name, prefer `lark-cli base +record-upsert`
- If you need to set up a filter view, prefer `lark-cli base +view-set-filter`
- If you need record history, prefer `lark-cli base +record-history-list`

The native API is better suited to the following two situations:

- When you need to check the request parameters of `schema base.<resource>.<method>` step by step
- When you need precise control of single table / field / record / view operations
