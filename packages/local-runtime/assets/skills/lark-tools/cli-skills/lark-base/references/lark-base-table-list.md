# base +table-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 하나의 테이블을 페이지 단위로 나열한다.

## 권장 명령

```bash
lark-cli base +table-list \
  --base-token app_xxx \
  --offset 0 \
  --limit 50
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--offset <n>` | 아니요 | 페이지 오프셋, 기본 `0` |
| `--limit <n>` | 아니요 | 페이지 크기. 기본값 `50`, 범위 `1-100` |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/tables
```

## 반환 핵심

- `items / offset / limit / count / total`을 반환한다.
- `items`은 `table_id`와 `table_name`으로 간소화된다.

## 함정

- ⚠️ `+table-list`은(는) 동시 호출 금지. 여러 Base를 일괄 나열할 때는 반드시 순차 실행한다.

## 참고

- [lark-base-table.md](lark-base-table.md) — table 색인 페이지
