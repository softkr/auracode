# base +field-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

필드 하나를 생성한다.

## Agent 최소 워크플로

1. 먼저 `formula` / `lookup`인지 판단한다.
2. 맞으면: 해당 guide를 먼저 읽는다.
3. guide를 읽기 전에는 formula / lookup 필드를 바로 생성하지 않는다.
4. guide를 읽은 뒤 `--json`을 구성해 필드를 생성한다.
5. 테이블 간 formula / lookup이면 **대상 테이블**의 구조를 추가로 조회한다.

## 권장 명령

```bash
lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"예산","type":"number","precision":2}' 

lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"상태","type":"select","multiple":false,"options":[{"name":"Todo","hue":"Blue","lightness":"Lighter"},{"name":"Done","hue":"Green","lightness":"Light"}]}'

lark-cli base +field-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"담당자","type":"user","multiple":false,"description":"레코드의 직접 담당자를 표시한다. 협업 규약은 [팀 필드 규약](https://example.com/field-spec) 참고"}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--json <body>` | 예 | 필드 속성 JSON 객체 |
## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/fields
```

## JSON 값 규격

- `--json`은 반드시 **JSON 객체**여야 하며, 최상위에 필드 정의를 바로 전달한다. 한 겹 더 감싸지 않는다.
- 최상위에 최소한 `name`, `type`을 포함한다.
- 필드 설명이 필요하면 `description`을 바로 전달한다. 일반 텍스트와 Markdown 링크를 지원한다. 예: `협업 규약은 [팀 필드 규약](https://example.com/field-spec) 참고`.
- `type`에 따라 필수 하위 필드가 다르다:
  - `select`: `multiple` + `options` 사용(`options`에는 `name/hue/lightness`만 전달하고 `id`는 전달하지 않음).
  - `link`: `link_table` 필수, `bidirectional`, `bidirectional_link_field_name`은 선택.
  - `formula`: `expression` 필수. formula guide를 먼저 읽고 생성.
  - `lookup`: `from`, `select`, `where` 필수. lookup guide를 먼저 읽고 생성.

**올바름(base +field-create)**

```json
{
  "name": "상태",
  "type": "select",
  "multiple": false,
  "options": [
    { "name": "Todo", "hue": "Blue", "lightness": "Lighter" },
    { "name": "Done", "hue": "Green", "lightness": "Light" }
  ]
}
```

**필드 설명 예시**

```json
{
  "name": "담당자",
  "type": "user",
  "multiple": false,
  "description": "레코드의 직접 담당자를 표시한다. 협업 규약은 [팀 필드 규약](https://example.com/field-spec) 참고"
}
```

## 반환 핵심

- `field`와 `created: true`를 반환한다.

## 워크플로


1. formula / lookup 필드는 반드시 해당 가이드를 먼저 읽는다. 읽기 전에는 바로 생성하지 않는다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ `type`이 `formula` 또는 `lookup`이면 해당 guide를 먼저 읽고 생성한다.

## 참고

- [lark-base-field.md](lark-base-field.md) — field 색인 페이지
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut 필드 JSON 규격(권장)
- [formula-field-guide.md](formula-field-guide.md) — formula 가이드(수식 생성 시 필독)
- [lookup-field-guide.md](lookup-field-guide.md) — lookup 가이드(조회 참조 생성 시 필독)
