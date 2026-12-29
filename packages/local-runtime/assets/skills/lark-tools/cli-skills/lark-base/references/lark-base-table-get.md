# base +table-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

테이블 하나의 종합 정보(테이블 기본 정보, 전체 필드, 전체 뷰)를 가져온다.

## 권장 명령

```bash
lark-cli base +table-get \
  --base-token app_xxx \
  --table-id tbl_xxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID(`id`는 반드시 `tbl`로 시작) 또는 테이블 이름 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id
```

- CLI는 내부적으로 `/fields`와 `/views`도 조회해 합쳐서 출력한다.

## 반환 핵심

- `table`, `fields`, `views` 세 부분의 데이터를 반환한다.
- 먼저 테이블 구조를 파악한 뒤 필드나 뷰 작업을 이어 가기에 적합하다.

## 함정

- ⚠️ `--table-id`에 `id`를 전달할 때는 반드시 `tbl`로 시작해야 한다. 아니면 먼저 사용자에게 어느 테이블인지 묻거나, `+table-list`(으)로 테이블 목록을 조회해 확인한다.
- ⚠️ `--table-id`은(는) 테이블 이름도 지원하지만, 이름이 중복될 수 있으면 `tbl_xxx`를 우선 전달하는 것을 권장한다.

## 참고

- [lark-base-table.md](lark-base-table.md) — table 색인 페이지
- [lark-base-field-list.md](lark-base-field-list.md) — 필드 목록
- [lark-base-view-list.md](lark-base-view-list.md) — 뷰 목록
