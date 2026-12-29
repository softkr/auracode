# base +view-get-visible-fields

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

표시 필드 구성을 가져온다.

## 권장 명령

```bash
lark-cli base +view-get-visible-fields \
  --base-token XXXXXX \
  --table-id tblXXX \
  --view-id vewXXX
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id_or_name>` | 예 | 뷰 ID 또는 뷰 이름 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id/visible_fields
```

## 반환 핵심

- 현재 뷰의 표시 필드 목록을 반환한다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
