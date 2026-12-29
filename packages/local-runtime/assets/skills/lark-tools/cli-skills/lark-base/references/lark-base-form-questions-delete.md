# base +form-questions-delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 양식에서 질문을 일괄 삭제한다. **되돌릴 수 없는 작업**이므로 실행 전에 반드시 확인한다.

## 명령

```bash
# 질문 하나 삭제
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001"]'

# 여러 질문 일괄 삭제
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001","q_002","q_003"]'

# 미리보기(실제 실행하지 않음)
lark-cli base +form-questions-delete \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --question-ids '["q_001"]' \
  --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 양식 ID |
| `--question-ids <json>` | 예 | 삭제할 질문 ID의 JSON 배열, 최대 10개, 예: `'["q_001","q_002"]'` |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 출력 형식

```json
{
  "ok": true,
  "data": {
    "deleted": true,
    "question_ids": ["q_001", "q_002"]
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **위험도가 높은 쓰기 작업(삭제)**이다 — 실행 전에 반드시 사용자에게 명확히 확인하고, 되돌릴 수 없음을 알려야 한다.

1. 먼저 `+form-questions-list`로 질문 목록을 보고 삭제할 `id` 확인
2. 사용자에게 삭제할 질문 제목과 ID를 보여 주고 명확한 확인을 기다림
3. 삭제를 실행하고 결과 보고

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
