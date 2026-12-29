# base +form-questions-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 양식/설문의 모든 질문을 나열한다. 읽기 전용 작업이며 데이터를 수정하지 않는다.

## 명령

```bash
# 양식의 모든 질문 나열
lark-cli base +form-questions-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# 표 형식으로 표시
lark-cli base +form-questions-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --format table

# 앱 신원(bot) 사용
lark-cli base +form-questions-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --as bot
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 양식 ID |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 출력 형식

각 질문은 다음 필드를 포함한다:

| 필드 | 설명 |
|------|------|
| `id` | 질문 ID(테이블의 field_id) |
| `title` | 질문 제목 |
| `description` | 질문 설명 |
| `required` | 필수 여부 |

```json
{
  "ok": true,
  "data": {
    "questions": [
      {
        "id": "q_001",
        "title": "이름이 무엇인가요?",
        "description": "실명을 입력하세요",
        "required": true
      },
      {
        "id": "q_002",
        "title": "연락처가 무엇인가요?",
        "description": "휴대전화 번호 또는 이메일",
        "required": false
      }
    ],
    "total": 2
  }
}
```

## 안내

- 질문 `id`는 테이블의 `field_id`와 같다
- 반환되는 질문 목록은 순서대로 정렬되어 있다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
