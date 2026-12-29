# base +view-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

뷰를 하나 이상 만든다.

## 권장 명령

```bash
lark-cli base +view-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"name":"진행 중","type":"grid"}' 

lark-cli base +view-create \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '[{"name":"진행 중","type":"grid"},{"name":"캘린더","type":"calendar"}]'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--json <body>` | 예 | 뷰 JSON 객체 또는 배열 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/views
```

## 반환 핵심

- 항상 `views` 배열을 반환한다. 뷰를 하나만 만들어도 마찬가지다.

## 핵심 규칙

- `type`은 `grid` `kanban` `gallery` `calendar` `gantt`만 지원한다.
- `/views`는 `type=form`을 받지 않는다. 폼 생성은 `/forms`를 사용한다.
- `name` 필수. 길이 `1..100`이며 같은 테이블 안에서 고유해야 한다.

## JSON 구조(`--json`)

단일 객체 또는 객체 배열을 지원한다:

```json
{ "name": "진행 중", "type": "grid" }
```

```json
[
  { "name": "진행 중", "type": "grid" },
  { "name": "캘린더", "type": "calendar" }
]
```


## JSON Schema(원문)

```json
{"type":"object","properties":{"type":{"type":"string","enum":["grid","kanban","gallery","gantt","calendar"],"default":"grid","description":"view type"},"name":{"type":"string","minLength":1,"maxLength":100,"description":"View name"}},"required":["name"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}

```

## 워크플로


1. 여러 뷰를 일괄 생성할 때는 배열로 한 번에 제출해 중복 호출을 줄인다.
2. 사용자가 "뷰의 필드 순서 보기"나 "표시 필드 보기"를 원하면 `+view-get-visible-fields`(으)로 현재 `visible_fields`를 읽는다.
3. 사용자가 "뷰의 필드 순서"나 "표시 필드"도 함께 요청하면, 생성 후 반드시 이어서 `+view-set-visible-fields`을(를) 호출해 `visible_fields`를 설정한다. `+view-create` 자체는 필드 순서/표시 여부 구성을 담당하지 않는다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
