# base +field-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

테이블 하나의 필드를 페이지 단위로 나열한다.

## 권장 명령

```bash
lark-cli base +field-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --offset 0 \
  --limit 100
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--offset <n>` | 아니요 | 페이지 오프셋, 기본 `0` |
| `--limit <n>` | 아니요 | 페이지 크기, 기본 `100`, 범위 `1-200` |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields
```

## 반환 핵심

- 필드 목록과 `offset / limit / count / total`을 반환한다.

## 함정

- ⚠️ `+field-list`는 동시 호출 금지. 여러 테이블의 필드를 일괄 조회할 때는 직렬로만 실행.

## 참고

- [lark-base-field.md](lark-base-field.md) — field 색인 페이지
