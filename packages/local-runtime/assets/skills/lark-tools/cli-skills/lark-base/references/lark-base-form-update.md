# base +form-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 테이블의 지정한 양식 이름이나 설명을 업데이트한다.

## 명령

```bash
# 양식 이름 업데이트
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --name "새 양식 이름"

# 설명 업데이트(일반 텍스트)
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --description "새 설명 내용"

# 설명 업데이트(링크 포함)
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --description "새 설명, [자세히 알아보기](https://example.com)"

# 이름과 설명 동시 업데이트
lark-cli base +form-update \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --name "새 양식 이름" \
  --description "새 설명 내용"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 양식 ID |
| `--name <name>` | 아니요 | 새 양식 이름 |
| `--description <string>` | 아니요 | 새 양식 설명(일반 텍스트 또는 Markdown 링크, 예: `[텍스트](https://example.com)`) |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

> `--name`과 `--description` 중 최소 하나를 전달해야 하며, 그렇지 않으면 실제 변경이 없다.

## 출력 형식

업데이트된 양식 정보를 반환한다:

```json
{
  "ok": true,
  "data": {
    "id": "vewX58te9D",
    "name": "새 양식 이름",
    "description": "새 설명 내용"
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. `form_id` 확인(`+form-list`로 획득 가능)
2. 수정할 필드 확인
3. 명령을 실행하고 업데이트 후 값 보고

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
