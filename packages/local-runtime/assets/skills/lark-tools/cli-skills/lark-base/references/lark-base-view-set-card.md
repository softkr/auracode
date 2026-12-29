# base +view-set-card

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

카드 구성을 업데이트한다.

## 권장 명령

```bash
lark-cli base +view-set-card \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json {"cover_field":"fld_cover"}
```

## JSON 구조

```json
{
  "cover_field": "fld_cover"
}
```

```json
{
  "cover_field": null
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
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/card
```

## 반환 핵심

- 업데이트된 카드 구성을 반환한다.

## 구조 규칙

- `cover_field`: 필수. 필드 id 또는 필드 이름, 길이 `1..100`. `null`을 명시적으로 전달할 수도 있다
- `null`이 아니면 커버를 지원하는 필드여야 하며, 실제로는 `attachment` 필드이다
- `null`을 전달하면 커버 구성을 지운다


## JSON Schema(원문)

```json
{"type":"object","properties":{"cover_field":{"anyOf":[{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},{"type":"null"}],"description":"cover field id or name. must be a attachment field"}},"required":["cover_field"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## 워크플로


1. 먼저 `+view-get-card`(으)로 현재 상태를 가져온 뒤 수정하는 것을 권장한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ `gallery` / `kanban`만 지원한다.
- ⚠️ `cover_field`에는 아무 필드나 넣을 수 없다. 일반 텍스트/숫자 필드는 바로 오류가 난다.
- ⚠️ 커버를 지울 때는 반드시 `null`을 전달하고 빈 문자열을 전달하지 않는다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
- [lark-base-view-get-card.md](lark-base-view-get-card.md) — 카드 읽기
