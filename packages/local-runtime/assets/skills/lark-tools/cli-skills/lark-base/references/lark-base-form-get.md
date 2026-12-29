# base +form-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 테이블의 지정한 양식 상세를 조회한다. 읽기 전용 작업이며 데이터를 수정하지 않는다.

## 명령

```bash
# 양식 상세 조회
lark-cli base +form-get \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id>

# pretty 형식으로 표시
lark-cli base +form-get \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --format pretty

# 앱 신원(bot) 사용
lark-cli base +form-get \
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

| 필드 | 설명 |
|------|------|
| `id` | 양식 ID |
| `name` | 양식 이름 |
| `description` | 양식 설명 |

```json
{
  "ok": true,
  "data": {
    "id": "vewX58te9D",
    "name": "사용자 조사 설문",
    "description": "2024년도 사용자 만족도 조사"
  }
}
```

## 안내

- `form_id`는 `lark-cli base +form-list --base-token <token> --table-id <id>`로 얻을 수 있다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
