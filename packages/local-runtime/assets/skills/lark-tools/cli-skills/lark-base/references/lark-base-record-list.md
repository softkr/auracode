# base +record-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

테이블 하나의 레코드를 페이지 단위로 나열한다. 뷰로 필터하거나 필드로 반환 열을 잘라낼 수 있다.

> 기본은 `+record-list`를 우선 사용한다. 사용자가 명확한 검색 키워드를 준 경우에만 [lark-base-record-search.md](lark-base-record-search.md)를 사용한다.

## 반환 핵심 필드

| 필드 | 유형 | 설명 |
|------|------|------|
| `has_more` | boolean | 다음 페이지 데이터 존재 여부. `true`는 계속 넘길 수 있음, `false`는 마지막 페이지에 도달함 |
| `query_context.record_scope` | string | 레코드 범위: `all_records`(테이블 전체) 또는 `view_filtered_records`(뷰 필터 기준) |
| `query_context.field_scope` | string | 필드 범위: `selected_fields`(`--field-id` 명시 전달) / `view_visible_fields`(`--field-id` 미전달이며 뷰의 표시 필드 기준) / `all_fields`(`--field-id` 미전달이며 뷰 제한 없음) |

## 필드 반환 우선순위

- `query_context.field_scope`의 우선순위: `selected_fields`(explicit `--field-id`) > `view_visible_fields`(view visible fields) > `all_fields`(table all fields).

## 필요할 때 페이지 넘김 규칙

1. 먼저 `+record-list`를 한 번 실행해 첫 결과를 가져온다.
2. 반환된 `has_more`를 확인한다.
3. 다음 조건을 모두 충족할 때만 다음 페이지를 진행한다:
   - `has_more = true`
   - 사용자 질문에 더 많은 데이터가 필요함(예: “전부 내보내기”, “전체 상세 통계”, “다음 페이지 계속 불러오기”)
4. 사용자가 일부 결과만 원하면(예: “앞의 20건만 먼저”, “예시 데이터 먼저”) `has_more = true`여도 다음 페이지를 진행하지 않는다.
5. 다음 페이지를 진행할 때 `offset`은 읽은 건수만큼 늘리며, 사용자 요구를 충족하거나 `has_more = false`가 될 때까지 계속한다.

## 권장 명령

```bash
lark-cli base +record-list \
  --base-token XXXXXX \
  --table-id tblXXX \
  --offset 0 \
  --limit 100

lark-cli base +record-list \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX \
  --field-id fldStatus \
  --field-id 프로젝트명 \
  --offset 0 \
  --limit 50
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id>` | 아니요 | 뷰 ID. 전달하면 해당 뷰 결과만 읽음 |
| `--field-id <id_or_name>` | 아니요 | 필드 ID 또는 필드 이름. `--field-id`를 여러 번 전달해 반환 열을 잘라낼 수 있음 |
| `--offset <n>` | 아니요 | 페이지 오프셋, 기본 `0` |
| `--limit <n>` | 아니요 | 페이지 크기, 기본 `100`, 범위 `1-200`(최대 `200`, 초과하면 오류) |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/records
```

- 조회 파라미터에는 `view_id / field_id(repeatable) / offset / limit`가 붙는다.


## 함정

- ⚠️ `+record-list`는 동시 호출 금지. 여러 뷰나 여러 테이블을 일괄로 가져올 때는 반드시 직렬로 실행.
- ⚠️ `--limit`는 최대 `200`이며 `200`을 넘는 값을 전달하지 않는다.
- ⚠️ 페이지 처리 시 반환된 `has_more`를 우선 기준으로 계속 요청할지 판단하고, 전체 데이터를 무작정 미리 가져오지 않는다.
- ⚠️ `--field-id`는 필드 ID 또는 필드 이름을 받는다.
- ⚠️ 복잡한 필터는 가급적 뷰에 설정한 뒤 `--view-id`로 읽는다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
- [lark-base-view-set-filter.md](lark-base-view-set-filter.md) — 필터 설정
