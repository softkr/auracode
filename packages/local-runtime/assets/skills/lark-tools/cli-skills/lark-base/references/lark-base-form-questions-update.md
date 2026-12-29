# base +form-questions-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 양식/설문의 질문(제목, 설명, 필수 여부)을 일괄 업데이트한다.

## 명령

```bash
# 질문 하나의 제목 업데이트
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","title":"실명이 무엇인가요?"}]'

# 여러 질문 동시 업데이트
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[
    {"id":"q_001","title":"이름(필수)","required":true},
    {"id":"q_002","title":"연락처","required":false}
  ]'
  
# 질문 설명 업데이트(일반 텍스트)
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","description":"실명을 입력하세요"}]'
# 질문 설명 업데이트(링크 포함)
lark-cli base +form-questions-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"id":"q_001","description":"자세한 설명은 [도움말 문서](https://example.com/help)를 참고하세요"}]'  
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 양식 ID |
| `--questions <json>` | 예 | 질문 업데이트 JSON 배열, 최대 10개(아래 형식 참고) |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## `--questions` 형식

각 질문 객체는 반드시 `id`를 포함해야 하며, 나머지 필드는 필요에 따라 전달한다:

| 필드 | 필수 | 설명 |
|------|------|------|
| `id` | **예** | 질문 ID(field_id), 수정 불가 |
| `title` | 아니요 | 새 질문 제목 |
| `description` | 아니요 | 새 질문 설명(일반 텍스트 또는 Markdown 링크, 예: `[텍스트](https://example.com)`) |
| `required` | 아니요 | 필수 여부 |
| `option_display_mode` | 아니요 | 선택지 표시 방식(`select`만 유효): `0`=드롭다운, `1`=세로(기본), `2`=가로 |

## 출력 형식

업데이트된 질문 목록을 반환한다:

```json
{
  "ok": true,
  "data": {
    "items": [
      {"id": "q_001", "title": "이름(필수)", "required": true}
    ]
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 먼저 `+form-questions-list`로 기존 질문과 `id` 획득
2. `id`를 포함한 업데이트 배열 구성
3. 명령을 실행하고 업데이트 결과 보고

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
