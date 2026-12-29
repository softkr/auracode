# base +record-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

단일 레코드를 조회하며, 출력 필드를 선택적으로 잘라낼 수 있다.

## 권장 명령

```bash
lark-cli base +record-get \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--record-id <id>` | 예 | 레코드 ID |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/records/:record_id
```

## 반환 핵심

- 성공하면 인터페이스의 `data` 필드 내용을 바로 반환한다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
