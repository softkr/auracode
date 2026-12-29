# base +field-search-options

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

단일 선택 / 다중 선택 필드의 후보 항목을 검색한다.

## 권장 명령

```bash
lark-cli base +field-search-options \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --field-id fld_status \
  --keyword 완료 \
  --offset 0 \
  --limit 30
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--field-id <id_or_name>` | 예 | 필드 ID 또는 필드 이름 |
| `--keyword <text>` | 아니요 | 검색 키워드. API의 `query`에 매핑됨 |
| `--offset <n>` | 아니요 | 페이지 오프셋, 기본 `0` |
| `--limit <n>` | 아니요 | 페이지 크기, 기본 `30` |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables/:table_id/fields/:field_id/options
```

## 반환 핵심

- `options`, `total`, 그리고 되돌려 주는 `field_id / field_name / keyword`를 반환한다.

## 함정

- ⚠️ 선택지 집합이 있는 필드에만 적용된다. 일반 텍스트 / 숫자 필드에는 검색할 선택지가 없다.

## 참고

- [lark-base-field.md](lark-base-field.md) — field 색인 페이지
