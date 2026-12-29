# base +field-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

필드 하나의 전체 설정을 조회한다.

## 권장 명령

```bash
lark-cli base +field-get \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_xxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--field-id <id_or_name>` | 예 | 필드 ID 또는 필드 이름 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id
```

## 반환 핵심

- 전체 필드 설정을 반환하며, 업데이트 전 기준으로 삼기에 적합하다.

## 함정

- ⚠️ 이름이 같은 필드가 있으면 `fld_xxx` 전달을 우선 권장한다.

## 참고

- [lark-base-field.md](lark-base-field.md) — field 색인 페이지
