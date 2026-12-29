# base +view-rename

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

뷰 하나의 이름을 바꾼다.

## 권장 명령

```bash
lark-cli base +view-rename \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --view-id viw_xxx \
  --name "진행 중 고객"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--view-id <id_or_name>` | 예 | 뷰 ID 또는 뷰 이름 |
| `--name <name>` | 예 | 새 뷰 이름 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PATCH /open-apis/base/v3/bases/:base_token/tables/:table_id/views/:view_id
```

## 반환 핵심

- 업데이트된 `view` 데이터를 반환한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.

## 참고

- [lark-base-view.md](lark-base-view.md) — view 색인 페이지
