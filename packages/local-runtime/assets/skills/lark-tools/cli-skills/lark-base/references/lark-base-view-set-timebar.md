# base +view-set-timebar

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

타임라인 구성을 업데이트한다.

## 권장 명령

```bash
lark-cli base +view-set-timebar \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --json {"start_time":"fld_start","end_time":"fld_end","title":"fld_title"}
```

## JSON 구조

```json
{
  "start_time": "fld_start",
  "end_time": "fld_end",
  "title": "fld_title"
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
PUT /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/timebar
```

## 반환 핵심

- 업데이트된 타임라인 구성을 반환한다.

## 구조 규칙

- `start_time`: 필수. 필드 id 또는 필드 이름, 길이 `1..100`
- `end_time`: 필수. 필드 id 또는 필드 이름, 길이 `1..100`
- `title`: 필수. 필드 id 또는 필드 이름, 길이 `1..100`
- `start_time` / `end_time`은 타임바가 지원하는 날짜 계열 필드여야 한다. 현재는 `datetime` / `created_at` 같은 필드가 기준이며 필드 id를 우선 전달한다
- `title`은 보통 기본 필드를 전달해 항목 제목을 표시한다


## JSON Schema(원문)

```json
{"type":"object","properties":{"start_time":{"type":"string","minLength":1,"maxLength":100,"description":"start time field id or name (must be a datetime/created_at field)"},"end_time":{"type":"string","minLength":1,"maxLength":100,"description":"end time field id or name (must be a datetime/created_at field)"},"title":{"type":"string","minLength":1,"maxLength":100,"description":"title datasource field id or name"}},"required":["start_time","end_time","title"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## 워크플로


1. 먼저 `+view-get-timebar`(으)로 현재 상태를 가져온 뒤 수정하는 것을 권장한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ `calendar` / `gantt`만 지원한다.
- ⚠️ `start_time`과 `end_time`에는 일반 텍스트, 선택 옵션, 링크 필드를 넣을 수 없다.
- ⚠️ 필드가 없거나 유형이 맞지 않으면 바로 실패하므로 추측하지 않는다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
- [lark-base-view-get-timebar.md](lark-base-view-get-timebar.md) — 타임라인 읽기
