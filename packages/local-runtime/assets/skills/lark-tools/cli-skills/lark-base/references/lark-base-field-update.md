# base +field-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

기존 필드 하나를 업데이트한다.

## 권장 명령

```bash
lark-cli base +field-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx \
  --json '{"name":"상태","type":"select","multiple":false,"options":[{"name":"Todo","hue":"Blue","lightness":"Lighter"},{"name":"Doing","hue":"Orange","lightness":"Light"},{"name":"Done","hue":"Green","lightness":"Light"}]}'

lark-cli base +field-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx \
  --json '{"name":"담당자","type":"user","multiple":false,"description":"레코드의 직접 담당자를 표시한다. 협업 규약은 [팀 필드 규약](https://example.com/field-spec) 참고"}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--field-id <id_or_name>` | 예 | 필드 ID 또는 필드 이름 |
| `--json <body>` | 예 | 필드 속성 JSON 객체 |
## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id
```

## JSON 값 규격

- `--json`은 반드시 **JSON 객체**여야 하며, 최상위에 필드 정의를 바로 전달한다.
- 업데이트 의미는 `PUT`(필드 설정 전체 업데이트)이므로 일부 조각만 전달하지 않는다. 최소한 `name`, `type`을 명시하고 해당 유형에 필요한 핵심 설정을 모두 채운다.
- 필드 설명이 필요하면 `description`을 바로 전달한다. 일반 텍스트와 Markdown 링크를 지원한다. 예: `협업 규약은 [팀 필드 규약](https://example.com/field-spec) 참고`.
- `select` 업데이트 시: `options`는 여전히 객체 배열로 전달하며, 유효하지 않은 필드가 섞이지 않게 한다.
- `link` 업데이트 제한:
  - `link`가 아닌 필드를 `link`로 바꿀 수 없고, `link`를 `link`가 아닌 것으로 바꿀 수도 없다.
  - 기존 `link` 필드의 `bidirectional`은 바꿀 수 없다.

**권장 업데이트 예시**

```json
{
  "name": "상태",
  "type": "select",
  "multiple": false,
  "options": [
    { "name": "Todo", "hue": "Blue", "lightness": "Lighter" },
    { "name": "Doing", "hue": "Orange", "lightness": "Light" },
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

- `field`와 `updated: true`를 반환한다.

## 워크플로


1. 먼저 `+field-get`으로 현황을 가져온 뒤 최소한의 수정을 할 것을 권장한다.
2. `formula/lookup` 유형은 업데이트 전에 해당 가이드를 먼저 읽는다.

## 함정

- ⚠️ 필드 속성 전체 업데이트이며 patch가 아니다.
- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ `type`이 `formula` 또는 `lookup`이면 해당 가이드를 먼저 읽고 실행한다.

## 참고

- [lark-base-field.md](lark-base-field.md) — field 색인 페이지
- [lark-base-field-get.md](lark-base-field-get.md) — 필드 조회
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut 필드 JSON 규격(권장)
- [formula-field-guide.md](formula-field-guide.md) — formula 가이드(수식 업데이트 전 필독)
- [lookup-field-guide.md](lookup-field-guide.md) — lookup 가이드(조회 참조 업데이트 전 필독)
