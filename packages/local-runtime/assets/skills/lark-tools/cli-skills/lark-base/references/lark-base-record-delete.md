# base +record-delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

레코드 하나를 삭제한다.

## 권장 명령

```bash
lark-cli base +record-delete \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --yes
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
DELETE /open-apis/base/v3/bases/:base_token/tables/:table_id/records/:record_id
```

## 반환 핵심

- `deleted: true`와 `record_id`를 반환한다.

## 워크플로

> 이는 **위험도가 높은 쓰기 작업**이다. CLI 계층은 `--yes`를 명시적으로 전달하도록 요구한다. 사용자가 삭제를 명확히 요구했고 대상이 분명하면 `--yes`를 붙여 바로 실행하고, 다시 확인하지 마세요.

1. 먼저 `+record-get`으로 대상 레코드를 확인할 것을 권장한다.
2. 대상 레코드가 여전히 불분명할 때만 추가로 묻는다. 삭제 의도와 대상이 모두 분명하면 바로 실행한다.

## 함정

- ⚠️ 위험도가 높은 쓰기 작업이며 삭제 후 복구할 수 없다.
- ⚠️ `--yes`를 빠뜨리면 CLI가 차단한다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
