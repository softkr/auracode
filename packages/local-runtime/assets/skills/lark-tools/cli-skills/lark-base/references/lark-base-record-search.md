# base +record-search

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

키워드로 레코드를 검색한다. CLI는 `--json`으로 요청 본문을 그대로 전달한다.

## 적용 시나리오

- 키워드로 레코드를 검색해야 할 때.
- 사용자가 명확한 검색 키워드(`keyword`)를 이미 제공했을 때.
- `view_id / select_fields`를 함께 전달해 검색 범위와 반환 필드를 제어해야 할 때.
- 집계 통계에는 사용하지 않는다. SUM/AVG/COUNT/MAX/MIN이 관련되면 `+data-query`를 사용한다.

## 권장 명령

```bash
lark-cli base +record-search \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"keyword":"Created","search_fields":["Title","fld_owner"],"offset":0,"limit":100}'

lark-cli base +record-search \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"view_id":"vewXXX","keyword":"Alice","search_fields":["Title","Owner"],"select_fields":["Title","Owner","Status"],"offset":0,"limit":50}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--json <object>` | 예 | 검색 요청 본문 JSON(구조 요건은 아래 “JSON 요건” 참고) |

## 반환 핵심 필드

| 필드 | 유형 | 설명 |
|------|------|------|
| `query_context.record_scope` | string | 레코드 범위: `all_records`(테이블 전체) / `view_filtered_records`(`view_id`로 뷰 레코드에 한정) |
| `query_context.field_scope` | string | 필드 범위: `selected_fields`(`select_fields` 명시 전달) / `view_visible_fields`(`select_fields` 미전달이며 뷰의 표시 필드 기준) / `all_fields`(`select_fields` 미전달이며 뷰 제한 없음) |
| `query_context.search_scope` | string | 실제 검색에 참여한 필드 집합, 형식은 `fieldTitle(Title), fieldOwner(Owner)`와 유사 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/search
```

### JSON 형식 요건

| 필드 | 필수 | 유형 | 제약 |
|------|------|------|------|
| `view_id` | 아니요 | string | 전달하면 해당 뷰 범위에서만 검색하고, 기본으로 그 뷰의 표시 필드 기준으로 결과 반환 |
| `keyword` | 예 | string | 비어 있으면 안 됨, 최소 길이 `1` |
| `search_fields` | 예 | string[] | 배열 길이 `1-20`. 각 항목은 필드 `field_id` 또는 필드 이름이며, 이 필드들에서 키워드 검색 |
| `select_fields` | 아니요 | string[] | 배열 길이 `<=50`. 각 항목은 필드 `field_id` 또는 필드 이름 |
| `offset` | 아니요 | int | `>=0`, 기본 `0` |
| `limit` | 아니요 | int | `1-200`, 기본 `10` |

## 함정

- ⚠️ `+record-search`는 검색용이며 집계 분석용이 아니다. 집계 상황에는 `+data-query`를 사용한다.
- ⚠️ 일부 필드는 검색을 지원하지 않는다(예: `attachment`, `link`). 전달해도 보통 오류는 나지 않지만 해당 레코드가 검색되지 않을 수 있다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
- [lark-base-record-list.md](lark-base-record-list.md) — 페이지 단위 목록 읽기
- [lark-base-data-query.md](lark-base-data-query.md) — 집계 분석
