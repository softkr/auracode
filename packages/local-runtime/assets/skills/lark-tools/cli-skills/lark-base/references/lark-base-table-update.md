# base +table-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

테이블 하나의 이름을 바꾼다.

## 권장 명령

```bash
lark-cli base +table-update \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --name "핵심 고객 명단"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--name <name>` | 예 | 새 테이블 이름 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PATCH /open-apis/base/v3/bases/:base_token/tables/:table_id
```

## 반환 핵심

- `table`과 `updated: true`를 반환한다.
- 현재는 이름 변경만 지원한다.

## 워크플로


1. 먼저 `+table-get`(으)로 대상 테이블을 확인하는 것을 권장한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.

## 참고

- [lark-base-table.md](lark-base-table.md) — table 색인 페이지
- [lark-base-table-get.md](lark-base-table-get.md) — 테이블 상세 조회
