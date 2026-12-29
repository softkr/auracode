# base +view-set-filter

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

필터 구성을 업데이트한다.

## 권장 명령

```bash
lark-cli base +view-set-filter \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json '{"logic":"and","conditions":[["fld_status","intersects",["Doing"]],["fld_owner","intersects",[{"id":"ou_xxx"}]],["fld_end","empty"]]}'
```

## JSON 구조

```json
{
  "logic": "and",
  "conditions": [
    ["fld_status", "intersects", ["Doing"]],
    ["fld_owner", "intersects", [{ "id": "ou_xxx" }]],
    ["fld_end", "empty"]
  ]
}
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id_or_name>` | 예 | 뷰 ID 또는 뷰 이름 |
| `--json <body>` | 예 | JSON 객체 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/filter
```

## 반환 핵심

- 업데이트된 필터 구성을 반환한다.

## 구조 규칙

- `logic`: 선택. `and` / `or`, 기본값 `and`
- `conditions`: 배열. 비어 있어도 된다. 각 항목은 반드시 `[field, operator, value?]`
- `field`: 필드 id 또는 필드 이름, 길이 `1..100`
- `operator`：`== != > >= < <= intersects disjoint empty non_empty`
- `value`: 필드 유형에 맞게 작성한다. `empty` / `non_empty`는 `value`를 생략할 수 있다

### 일반적인 `value` 형태

- `text` / `location` / `formula`: 문자열
- `number` / `auto_number`: 숫자
- `select`：`["Todo"]`
- `user` / `created_by` / `updated_by`：`[{ "id": "ou_xxx" }]`
- `link`：`[{ "id": "rec_xxx" }]`
- `checkbox`：`true` / `false`
- `datetime` / `created_at` / `updated_at`：`"ExactDate(YYYY-MM-DD)"`、`"Today"`、`"Tomorrow"`、`"Yesterday"`


## JSON Schema(원문)

```json
{"type":"object","properties":{"logic":{"type":"string","enum":["and","or"],"default":"and","description":"Filter Condition Logic"},"conditions":{"type":"array","items":{"type":"array","minItems":3,"maxItems":3,"items":[{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},{"type":"string","enum":["==","!=",">",">=","<","<=","intersects","disjoint","empty","non_empty"],"description":"Condition operator"},{"anyOf":[{"not":{}},{"anyOf":[{"anyOf":[{"type":"string","description":"text & formula & location field support string as filter value"},{"type":"number","description":"number & auto_number(the underfly incremental_number) field support number as filter value"},{"type":"array","items":{"type":"string","description":"option name"},"description":"select field support one option: [\"option1\"] or multiple options: `[\"option1\", \"option2\"]` as filter value."},{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","description":"record id"}},"required":["id"],"additionalProperties":false},"description":"link field support record id list as filter value"},{"type":"string","description":"\ndatetime & create_at & updated_at field support relative and absolute filter value.\nabsolute:\n- \"ExactDate(yyyy-MM-dd)\"\nrelative:\n- Today\n- Tomorrow\n- Yesterday\n"},{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","description":"user id"}},"required":["id"],"additionalProperties":false},"description":"user field support user id list as filter value"},{"type":"boolean","description":"checkbox field support boolean as filter value"}]},{"type":"null"}]}]}],"description":"one condition expression. shape: [field_id, filter_operator, value]. when operator is \"empty\" or \"non_empty\", the value is not required."},"default":[]}},"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## 워크플로


1. 먼저 `+view-get-filter`(으)로 현재 상태를 가져온 뒤 최소한으로 수정하는 것을 권장한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ 조건은 반드시 tuple을 사용한다. 구버전 `{"field_name":...,"operator":...}` 객체 스타일은 더 이상 쓰지 않는다.
- ⚠️ `empty` / `non_empty`에는 value를 억지로 넣지 않는다. `select` / `user` / `link`에도 단일 값을 바로 쓰지 않는다.
- ⚠️ 날짜 값은 `ExactDate(...)` 감싸기를 유지해야 하며 날짜 문자열을 그대로 쓰지 않는다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
- [lark-base-view-get-filter.md](lark-base-view-get-filter.md) — 필터 읽기
