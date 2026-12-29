# base +view-set-visible-fields

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

뷰의 표시 필드 목록을 업데이트한다(뷰의 필드 순서도 함께 제어).

## 권장 명령

```bash
lark-cli base +view-set-visible-fields \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX \
  --json '{"visible_fields":["제목","fldXXX"]}'
```

## JSON 구조

```json
{
  "visible_fields": ["제목", "fldXXX"]
}
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id_or_name>` | 예 | 뷰 ID 또는 뷰 이름 |
| `--json <body>` | 예 | JSON 객체. 반드시 `visible_fields`를 포함해야 한다 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/visible_fields
```

**API body 형식:**

```json
{
  "visible_fields": ["제목", "fldXXX"]
}
```

## 반환 핵심

- 표시 필드 목록과 순서를 반환한다(`primaryField`는 강제로 맨 위에 고정된다).

## 구조 규칙

- `visible_fields`: 문자열 배열. 각 항목은 필드 id 또는 필드 이름
- 배열 순서가 뷰의 필드 순서를 정한다. 기본 필드 `primaryField`가 반드시 존재하고 첫 번째여야 하며, 그렇지 않으면 API가 강제로 첫 번째로 올린다
- `--json`에는 반드시 객체를 전달한다: `{ "visible_fields": [...] }`

## 워크플로

1. 사용자가 "필드 순서 변경"이나 "표시 필드 설정"을 요청하면 이 명령을 바로 사용한다.
2. 필드 이름 중복이나 이후 이름 변경에 따른 모호함을 피하려면 필드 id를 우선 사용하는 것을 권장한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ API의 최종 결과는 백엔드의 `primaryField` 강제 표시 규칙에 영향을 받으므로, 반환 순서가 전달한 배열과 다를 수 있다.
- ⚠️ 필드 이름을 전달할 때는 현재 테이블의 실제 필드 이름과 정확히 일치해야 한다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
