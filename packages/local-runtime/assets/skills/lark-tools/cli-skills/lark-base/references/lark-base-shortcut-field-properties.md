# base shortcut field JSON 규격(lark-base-shortcut-field-properties)

> 적용 명령: `lark-cli base +field-create`, `lark-cli base +field-update`

이 문서는 AI가 구버전 `type=숫자 + field_name + property` 구조를 섞어 쓰지 않도록, **shortcut으로 필드를 쓸 때** 권장하는 `--json` 형식을 정의한다.

## 1. 최상위 규칙(반드시 준수)

- `--json`은(는) 반드시 JSON 객체여야 한다.
- 최상위는 `type` + `name` + 유형별 고유 필드로 통일한다.
- 필드 설명이 필요하면 `description`을 바로 전달한다. 일반 텍스트와 Markdown 링크를 지원한다.
- 구버전 구조를 사용하지 않는다: `field_name`, `property`, `ui_type`, 숫자 열거형 `type`.
- `+field-update`은(는) `PUT` 의미이므로, 먼저 `+field-get`을(를) 한 뒤 대상 필드 구성 전체를 제출하는 것을 권장한다.
- `type=formula` 또는 `type=lookup`을(를) 생성할 때는 해당 guide를 반드시 먼저 읽는다.

```json
{
  "type": "text",
  "name": "요구 배경",
  "description": "요구 배경과 알려진 제약을 기록한다. 작성 기준은 [설명 템플릿](https://example.com/spec) 참고"
}
```

## 2. 유형별 형식과 예시

### 2.1 text

**요건**: `name` 필수. `description`은 선택. `style.type`은 선택이며 기본값은 `plain`.

```json
{
  "type": "text",
  "name": "제목",
  "style": { "type": "plain" }
}
```

`style.type` 자주 쓰는 값: `plain`, `phone`, `url`, `email`, `barcode`.

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "text", "description": "Text field type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "type": "object",
      "properties": { "type": { "type": "string", "enum": ["plain", "phone", "url", "email", "barcode"], "description": "Text style type" } },
      "required": ["type"],
      "additionalProperties": false,
      "description": "Text style",
      "default": { "type": "plain" }
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Text field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.2 number

**요건**: `name` 필수. `style.type`은 주로 `plain/currency/progress/rating`.

```json
{
  "type": "number",
  "name": "작업 시간",
  "style": {
    "type": "plain",
    "precision": 2,
    "percentage": false,
    "thousands_separator": true
  }
}
```

```json
{
  "type": "number",
  "name": "예산",
  "style": { "type": "currency", "precision": 2, "currency_code": "CNY" }
}
```

```json
{
  "type": "number",
  "name": "완성도",
  "style": { "type": "progress", "percentage": true, "color": "Blue" }
}
```

```json
{
  "type": "number",
  "name": "평점",
  "style": { "type": "rating", "icon": "star", "min": 1, "max": 5 }
}
```

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "number", "description": "Number field type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "anyOf": [
        {
          "type": "object",
          "properties": {
            "type": { "type": "string", "const": "plain", "description": "Plain style type" },
            "precision": { "type": "number", "minimum": 0, "maximum": 4, "default": 2, "description": "Decimal precision" },
            "percentage": { "type": "boolean", "default": false, "description": "Use percentage" },
            "thousands_separator": { "$ref": "#/properties/style/anyOf/0/properties/percentage", "default": false, "description": "Use thousand separator" }
          },
          "required": ["type"],
          "additionalProperties": false,
          "description": "Plain number style"
        },
        {
          "type": "object",
          "properties": {
            "type": { "type": "string", "const": "currency", "description": "Currency style type" },
            "precision": { "type": "number", "minimum": 0, "maximum": 4, "default": 2, "description": "Decimal precision" },
            "currency_code": {
              "type": "string",
              "enum": ["CNY", "USD", "EUR", "GBP", "AED", "AUD", "BRL", "CAD", "CHF", "HKD", "INR", "IDR", "JPY", "KRW", "MOP", "MXN", "MYR", "PHP", "PLN", "RUB", "SGD", "THB", "TRY", "TWD", "VND"],
              "default": "CNY",
              "description": "Currency code"
            }
          },
          "required": ["type"],
          "additionalProperties": false,
          "description": "Currency style"
        },
        {
          "type": "object",
          "properties": {
            "type": { "type": "string", "const": "progress", "description": "Progress style type" },
            "percentage": { "$ref": "#/properties/style/anyOf/0/properties/percentage", "default": true, "description": "Use percentage" },
            "color": {
              "type": "string",
              "enum": ["Blue", "Purple", "DarkGreen", "Green", "Cyan", "Orange", "Red", "Gray", "WhiteToBlueGradient", "WhiteToPurpleGradient", "WhiteToOrangeGradient", "GreedToRedGradient", "RedToGreenGradient", "BlueToPinkGradient", "PinkToBlueGradient", "SpectralGradient"],
              "description": "Progress color"
            }
          },
          "required": ["type", "color"],
          "additionalProperties": false,
          "description": "Progress style"
        },
        {
          "type": "object",
          "properties": {
            "type": { "type": "string", "const": "rating", "description": "Rating style type" },
            "icon": { "type": "string", "enum": ["star", "heart", "thumbsup", "fire", "smile", "lightning", "flower", "number"], "default": "star", "description": "Rating icon" },
            "min": { "type": "integer", "minimum": 0, "maximum": 1, "default": 1, "description": "Minimum rating" },
            "max": { "type": "integer", "minimum": 1, "maximum": 10, "default": 5, "description": "Maximum rating" }
          },
          "required": ["type"],
          "additionalProperties": false,
          "description": "Rating style"
        }
      ],
      "default": { "type": "plain" },
      "description": "Number style"
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Number field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.3 select(단일 선택/다중 선택)

**요건**: `name` 필수. `multiple`로 단일/다중 선택을 제어한다. `options`는 객체 배열.

```json
{
  "type": "select",
  "name": "상태",
  "multiple": false,
  "options": [
    { "name": "Todo", "hue": "Blue", "lightness": "Lighter" },
    { "name": "Done", "hue": "Green", "lightness": "Light" }
  ]
}
```

- `options[].name` 필수.
- `options`에 `id`를 전달하지 않는다(생성 시에는 백엔드가 만든다).

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "select", "description": "Select field type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "multiple": { "type": "boolean", "default": false, "description": "Allow multiple" },
    "options": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": { "type": "string", "description": "Option name" },
          "hue": { "type": "string", "enum": ["Red", "Orange", "Yellow", "Lime", "Green", "Turquoise", "Wathet", "Blue", "Carmine", "Purple", "Gray"], "description": "Option hue", "default": "Blue" },
          "lightness": { "type": "string", "enum": ["Lighter", "Light", "Standard", "Dark", "Darker"], "description": "Option lightness", "default": "Lighter" }
        },
        "required": ["name"],
        "additionalProperties": false,
        "description": "Select option"
      },
      "maxItems": 10000,
      "description": "Static options"
    }
  },
  "required": ["type", "name", "options"],
  "additionalProperties": false,
  "description": "Select field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.4 datetime / created_at / updated_at

**요건**: `name` 필수. `style.format`은 선택.

```json
{
  "type": "datetime",
  "name": "마감 시간",
  "style": { "format": "yyyy-MM-dd HH:mm" }
}
```

```json
{ "type": "created_at", "name": "생성 시간", "style": { "format": "yyyy/MM/dd" } }
```

```json
{ "type": "updated_at", "name": "수정 시간", "style": { "format": "yyyy/MM/dd HH:mm" } }
```

**Schema - datetime**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "datetime", "description": "Date time type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "type": "object",
      "properties": { "format": { "type": "string", "enum": ["yyyy/MM/dd", "yyyy/MM/dd HH:mm", "yyyy/MM/dd HH:mm Z", "yyyy-MM-dd", "yyyy-MM-dd HH:mm", "yyyy-MM-dd HH:mm Z", "MM-dd", "MM/dd/yyyy", "dd/MM/yyyy"], "default": "yyyy/MM/dd", "description": "Date format" } },
      "additionalProperties": false,
      "default": { "format": "yyyy/MM/dd" },
      "description": "Date time style"
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Date time field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - created_at**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "created_at", "description": "Created time type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "type": "object",
      "properties": { "format": { "type": "string", "enum": ["yyyy/MM/dd", "yyyy/MM/dd HH:mm", "yyyy/MM/dd HH:mm Z", "yyyy-MM-dd", "yyyy-MM-dd HH:mm", "yyyy-MM-dd HH:mm Z", "MM-dd", "MM/dd/yyyy", "dd/MM/yyyy"], "default": "yyyy/MM/dd", "description": "Date format" } },
      "additionalProperties": false,
      "default": { "format": "yyyy/MM/dd" },
      "description": "Created time style"
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Created time field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - updated_at**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "updated_at", "description": "Modified time type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "type": "object",
      "properties": { "format": { "type": "string", "enum": ["yyyy/MM/dd", "yyyy/MM/dd HH:mm", "yyyy/MM/dd HH:mm Z", "yyyy-MM-dd", "yyyy-MM-dd HH:mm", "yyyy-MM-dd HH:mm Z", "MM-dd", "MM/dd/yyyy", "dd/MM/yyyy"], "default": "yyyy/MM/dd", "description": "Date format" } },
      "additionalProperties": false,
      "default": { "format": "yyyy/MM/dd" },
      "description": "Modified time style"
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Modified time field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.5 user / created_by / updated_by

```json
{ "type": "user", "name": "담당자", "multiple": true }
```

```json
{ "type": "created_by", "name": "생성자" }
```

```json
{ "type": "updated_by", "name": "수정자" }
```

**Schema - user**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "user", "description": "User field type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" }, "multiple": { "type": "boolean", "default": true, "description": "Allow multiple" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "User field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - created_by**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "created_by", "description": "Created by type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Created by field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - updated_by**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "updated_by", "description": "Modified by type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Modified by field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.6 link

**요건**: `link_table` 필수. `bidirectional`의 기본값은 `false`.

```json
{
  "type": "link",
  "name": "연결 작업",
  "link_table": "작업 테이블",
  "bidirectional": true,
  "bidirectional_link_field_name": "역방향 연결"
}
```

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "link", "description": "Link field type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "link_table": { "type": "string", "minLength": 1, "maxLength": 100, "description": "Linked table" },
    "bidirectional": { "type": "boolean", "default": false, "description": "Bidirectional link" },
    "bidirectional_link_field_name": { "$ref": "#/properties/name", "description": "Bidirectional link field name" }
  },
  "required": ["type", "name", "link_table"],
  "additionalProperties": false,
  "description": "Link field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.7 formula

**요건**: `expression` 필수.

```json
{
  "type": "formula",
  "name": "합계",
  "expression": "1+1"
}
```

**Schema**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "formula", "description": "Formula field type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" }, "expression": { "type": "string", "description": "Formula expression" } },
  "required": ["type", "name", "expression"],
  "additionalProperties": false,
  "description": "Formula field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.8 lookup

**요건**: `from`, `select`, `where` 필수. `aggregate`는 선택. `where.logic`은 `and/or`만 지원하며, `conditions`의 각 항목은 반드시 3요소 튜플 `[field, op, value]`이어야 한다.

```json
{
  "type": "lookup",
  "name": "상태 요약",
  "from": "작업 테이블",
  "select": "상태",
  "where": {
    "logic": "and",
    "conditions": [
      ["담당자", "==", { "type": "field_ref", "field": "현재 담당자" }],
      ["상태", "non_empty", null]
    ]
  },
  "aggregate": "raw_value"
}
```

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "lookup", "description": "Lookup field type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "from": { "type": "string", "minLength": 1, "maxLength": 100, "description": "Source data table" },
    "select": { "type": "string", "minLength": 1, "maxLength": 100, "description": "Field to aggregate from source table" },
    "where": {
      "type": "object",
      "properties": {
        "logic": { "type": "string", "enum": ["and", "or"], "default": "and", "description": "Filter Condition Logic" },
        "conditions": {
          "type": "array",
          "items": {
            "type": "array",
            "minItems": 3,
            "maxItems": 3,
            "items": [
              { "type": "string", "minLength": 1, "maxLength": 100, "description": "Field from source table to filter on" },
              { "type": "string", "enum": ["==", "!=", ">", ">=", "<", "<=", "intersects", "disjoint", "empty", "non_empty"], "description": "Condition operator" },
              {
                "anyOf": [
                  {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "type": { "type": "string", "const": "constant" },
                          "value": {
                            "anyOf": [
                              { "type": "string", "description": "text & formula & location field support string as filter value" },
                              { "type": "number", "description": "number & auto_number(the underfly incremental_number) field support number as filter value" },
                              { "type": "array", "items": { "type": "string", "description": "option name" }, "description": "select field support one option: [\"option1\"] or multiple options: `[\"option1\", \"option2\"]` as filter value." },
                              { "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "record id" } }, "required": ["id"], "additionalProperties": false }, "description": "link field support record id list as filter value" },
                              { "type": "string", "description": "\ndatetime & create_at & updated_at field support relative and absolute filter value.\nabsolute:\n- \"ExactDate(yyyy-MM-dd)\"\nrelative:\n- Today\n- Tomorrow\n- Yesterday\n" },
                              { "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "user id" } }, "required": ["id"], "additionalProperties": false }, "description": "user field support user id list as filter value" },
                              { "type": "boolean", "description": "checkbox field support boolean as filter value" }
                            ]
                          }
                        },
                        "required": ["type", "value"],
                        "additionalProperties": false,
                        "description": "Constant filter value"
                      },
                      {
                        "type": "object",
                        "properties": { "type": { "type": "string", "const": "field_ref" }, "field": { "type": "string", "minLength": 1, "maxLength": 100, "description": "Field id or name" } },
                        "required": ["type", "field"],
                        "additionalProperties": false,
                        "description": "Dynamic field reference from current table"
                      }
                    ]
                  },
                  { "type": "null" }
                ],
                "description": "Condition value (null for isEmpty/isNotEmpty)"
              }
            ],
            "description": "Lookup condition tuple: [fieldRef, operator, value?]"
          },
          "minItems": 1,
          "description": "Filter conditions"
        }
      },
      "required": ["conditions"],
      "additionalProperties": false
    },
    "aggregate": { "type": "string", "enum": ["raw_value", "sum", "average", "counta", "unique_counta", "max", "min", "unique"], "default": "raw_value", "description": "Aggregation function" }
  },
  "required": ["type", "name", "from", "select", "where"],
  "additionalProperties": false,
  "description": "Lookup field. You MUST Read xxx document first!",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.9 auto_number

```json
{
  "type": "auto_number",
  "name": "번호",
  "style": {
    "rules": [
      { "type": "text", "text": "TASK-" },
      { "type": "incremental_number", "length": 4 }
    ]
  }
}
```

**Schema**

```json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "auto_number", "description": "Auto number type" },
    "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" },
    "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" },
    "style": {
      "type": "object",
      "properties": {
        "rules": {
          "type": "array",
          "items": {
            "anyOf": [
              {
                "type": "object",
                "properties": { "type": { "type": "string", "const": "text", "description": "Text rule type" }, "text": { "type": "string", "description": "Prefix text" } },
                "required": ["type", "text"],
                "additionalProperties": false,
                "description": "Auto number text rule"
              },
              {
                "type": "object",
                "properties": { "type": { "type": "string", "const": "incremental_number", "description": "Increment rule type" }, "length": { "type": "integer", "minimum": 1, "maximum": 9, "description": "Serial length" } },
                "required": ["type", "length"],
                "additionalProperties": false,
                "description": "Auto number increment rule"
              },
              {
                "type": "object",
                "properties": {
                  "type": { "type": "string", "const": "created_time", "description": "Date rule type(auto fill record created date)" },
                  "date_format": { "type": "string", "enum": ["yyyyMMdd", "yyyyMM", "yyMM", "MMdd", "yyyy", "MM", "dd"], "description": "Date format" }
                },
                "required": ["type", "date_format"],
                "additionalProperties": false,
                "description": "Auto number date rule"
              }
            ]
          },
          "minItems": 1,
          "maxItems": 9,
          "description": "Numbering rules"
        }
      },
      "required": ["rules"],
      "additionalProperties": false,
      "default": {
        "rules": [
          { "type": "text", "text": "NO." },
          { "type": "incremental_number", "length": 3 }
        ]
      },
      "description": "Auto number style"
    }
  },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Auto number field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

### 2.10 attachment / location / checkbox

```json
{ "type": "attachment", "name": "첨부 파일" }
```

```json
{ "type": "location", "name": "위치" }
```

```json
{ "type": "checkbox", "name": "완료" }
```

**Schema - attachment**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "attachment", "description": "Attachment field type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Attachment field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - location**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "location", "description": "Location field type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Location field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

**Schema - checkbox**

```json
{
  "type": "object",
  "properties": { "type": { "type": "string", "const": "checkbox", "description": "Checkbox field type" }, "name": { "type": "string", "minLength": 1, "maxLength": 1000, "description": "Field name" }, "description": { "type": "string", "description": "Field description; supports plain text or Markdown links" } },
  "required": ["type", "name"],
  "additionalProperties": false,
  "description": "Checkbox field",
  "$schema": "http://json-schema.org/draft-07/schema#"
}
```

## 3. 권장 워크플로

1. `+field-list` / `+field-get`(으)로 현재 필드 구조를 먼저 가져온다.
2. 이 규격에 따라 `--json`을(를) 구성한다.
3. `type=formula/lookup`일 때는 해당 guide를 먼저 읽고 생성한다.
