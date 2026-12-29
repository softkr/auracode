# base shortcut record JSON specification (lark-base-shortcut-record-value)

> Applicable commands: `lark-cli base +record-upsert`

This file defines the recommended `--json` format for **writing records with shortcuts**, so that AI writes it correctly the first time.

## 1. Top-level rules (mandatory)

- `--json` must be a JSON object.
- Pass the field mapping directly at the top level: `{"field name or field ID": value}`.
- Within one payload, use only one kind of key (field name or field ID) for the same field; do not duplicate.
- Before writing, get the `type/style/multiple` of the fields with `+field-list`, then build the values.

## 2. Value formats and examples by type

### 2.1 text / phone / url

**Recommended value**: string.

```json
{
    "Title": "Hello",
    "Contact phone": "1380000000000",
    "Official website": "https://example.com"
}
```

**Schema**

```json
{ "type": "string", "description": "text field cell, example: \"one string and [one url](https://foo.bar)\"" }
```

### 2.2 number

**Recommended value**: number.

```json
{
    "Work hours": 12.5,
    "Budget": 3000
}
```

**Schema**

```json
{ "type": "number", "description": "number field cell, can be any float64 value" }
```

### 2.3 select (single select/multi-select/stage)

**Recommended values**:
- Single select: string
- Multi-select: array of strings

```json
{
    "Status": "Todo",
    "Tags": ["Backend", "High priority"]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "string", "description": "option name" }, "description": "select field cell, example: [\"option_1\", \"option_2\"]" }
```

### 2.4 datetime

**Recommended value**: a `YYYY-MM-DD HH:mm:ss` string (the safe way to write it).

```json
{
    "Deadline": "2026-03-24 10:00:00"
}
```

**Schema**

```json
{ "type": "string", "description": "datetime field cell. accepts common datetime strings and timestamp-like values. Prefer \"YYYY-MM-DD HH:mm:ss\" in requests because it is the most stable format and matches the API output. Example: \"2026-01-01 19:30:00\"" }
```

### 2.5 checkbox

**Recommended value**: boolean.

```json
{
    "Completed": true
}
```

**Schema**

```json
{ "type": "boolean", "description": "checkbox field cell" }
```

### 2.6 user

**Recommended value**: array of objects; each element has at least `id`.

```json
{
    "Owner": [
      { "id": "ou_xxx" }
    ]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "user id" } }, "required": ["id"], "additionalProperties": false }, "description": "user field cell, example: [{\"id\": \"ou_123\"}]" }
```

### 2.7 link

**Recommended value**: array of objects; each element has at least `id`.

```json
{
    "Linked tasks": [
      { "id": "rec_xxx" }
    ]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "record id" } }, "required": ["id"], "additionalProperties": false }, "description": "link field cell, example: [{\"id\": \"rec_123\"}]" }
```

### 2.8 location

**Recommended value**: object `{lng, lat}`.

```json
{
    "Coordinates": {
      "lng": 116.397428,
      "lat": 39.90923
    }
}
```

**Schema**

```json
{
  "type": "object",
  "properties": { "lng": { "type": "number", "description": "Longitude" }, "lat": { "type": "number", "description": "Latitude" } },
  "required": ["lng", "lat"],
  "additionalProperties": false,
  "description": "location field cell, example: {\"lng\": 113.94765, \"lat\": 22.528533}"
}
```

### 2.9 attachment

For an agent, attachment upload is a **separate path**: if the user wants to add a local file to a record, you MUST upload it to an existing record with `lark-cli base +record-upload-attachment`.

**Schema - attachment**

```json
{
  "type": "array",
  "items": { "type": "object", "properties": { "file_token": { "type": "string", "minLength": 0, "maxLength": 50 }, "name": { "type": "string", "minLength": 1, "maxLength": 255 } }, "required": ["file_token", "name"], "additionalProperties": false },
  "description": "attachment field cell. For agent, do not synthesize this payload via +record-upsert; must use +record-upload-attachment to upload files."
}
```

## 3. Read-only fields (do not write)

Treat the following fields as read-only when writing records:
- `auto_number`
- `lookup`
- `formula`
- `created_time` / `modified_time`
- `created_by` / `modified_by`

## 4. Ready-to-use complete example

```json
{
    "Title": "Created from shortcut",
    "Status": "Todo",
    "Tags": ["High priority", "External dependency"],
    "Work hours": 8,
    "Deadline": "2026-03-24 10:00:00",
    "Completed": false,
    "Owner": [{ "id": "ou_123" }],
    "Linked tasks": [{ "id": "rec_456" }],
    "Coordinates": { "lng": 116.397428, "lat": 39.90923 }
}
```
