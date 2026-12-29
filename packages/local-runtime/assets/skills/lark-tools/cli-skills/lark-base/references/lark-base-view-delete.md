# base +view-delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

뷰 하나를 삭제한다.

## 권장 명령

```bash
lark-cli base +view-delete \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx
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
DELETE /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id
```

## 반환 핵심

- 삭제 성공 상태와 대상 뷰 식별자를 반환한다.

## 워크플로


1. 먼저 `+view-get`(으)로 대상 뷰를 확인하는 것을 권장한다.
2. 삭제 전에 반드시 사용자에게 확인받는다.

## 함정

- ⚠️ 위험도가 높은 쓰기 작업이며 삭제 후 복구할 수 없다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
