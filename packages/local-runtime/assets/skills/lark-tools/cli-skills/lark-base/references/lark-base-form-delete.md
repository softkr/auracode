# base +form-delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 테이블의 지정한 양식을 삭제한다. **되돌릴 수 없는 작업**이므로 실행 전에 반드시 확인한다.

## 명령

```bash
# 양식 삭제
lark-cli base +form-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# 미리보기(실제 실행하지 않음)
lark-cli base +form-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 삭제할 양식 ID |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 출력 형식

```json
{
  "ok": true,
  "data": {
    "deleted": true,
    "form_id": "vewX58te9D"
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **위험도가 높은 쓰기 작업(삭제)**이다 — 실행 전에 반드시 사용자에게 명확히 확인하고, 되돌릴 수 없음을 알려야 한다.

1. 먼저 `+form-list` 또는 `+form-get`으로 대상 양식이 있는지 확인
2. 사용자에게 삭제할 양식의 이름과 ID를 보여 주고 명확한 확인을 기다림
3. 삭제 실행
4. 삭제 결과 보고

## 안내

- 삭제 전에 `+form-questions-list`로 양식 내용을 파악해 잘못 삭제하지 않도록 할 것을 권장
- `form_id`는 `+form-list`로 조회 가능

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
