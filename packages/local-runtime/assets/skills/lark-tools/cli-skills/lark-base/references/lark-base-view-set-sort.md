# base +view-set-sort

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

정렬 구성을 업데이트한다.

## 권장 명령

```bash
lark-cli base +view-set-sort \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json [{"field":"fld_priority","desc":true}]
```

## JSON 구조

```json
[
  { "field": "fld_priority", "desc": true }
]
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id_or_name>` | 예 | 뷰 ID 또는 뷰 이름 |
| `--json <body>` | 예 | JSON 객체 또는 배열 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/sort
```

## 반환 핵심

- 업데이트된 정렬 구성을 반환한다.

## 구조 규칙

- `sort_config`: 배열, 길이 `0..10`
- 각 항목:
  - `field`: 필드 id 또는 필드 이름, 길이 `1..100`
  - `desc`: 선택. 기본값 `false`
- `--json`에는 객체 `{"sort_config":[...]}`를 전달해도 되고 배열 `[...]`을 바로 전달해도 된다
- 배열을 바로 전달하면 CLI가 자동으로 `sort_config`로 감싼다


## JSON Schema(원문)

```json
{"type":"array","items":{"type":"object","properties":{"field":{"type":"string","minLength":1,"maxLength":100,"description":"Field id or name"},"desc":{"type":"boolean","default":false,"description":"define how to sort records"}},"required":["field"],"additionalProperties":false},"minItems":0,"maxItems":10,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## 워크플로


1. 같은 이름의 필드나 이후 이름 변경의 영향을 피하려면 필드 id를 우선 사용한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ 정렬은 `grid` / `kanban` / `gallery` / `gantt`만 지원한다.
- ⚠️ `sort_config`는 최대 10개이며 초과하면 바로 실패한다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
- [lark-base-view-get-sort.md](lark-base-view-get-sort.md) — 정렬 읽기
