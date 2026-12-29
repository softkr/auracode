# base +form-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 테이블에 새 양식을 생성한다.

## ⚠️ 주의 사항

- **테이블 선택**: 설문을 만들기 전에 먼저 생각할 것: 새로운 업무 영역인가? 그렇다면 `+table-create`로 새 테이블을 먼저 만드는 것을 권장
- **이름 일관성**: 설문 이름은 테이블 용도와 관련되어야 하며, 범용 테이블(예: "수집 테이블")에 관련 없는 설문을 만들지 않는다

## 명령

```bash
# 양식 생성(필수 파라미터만)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "사용자 조사 설문"

# 생성 시 설명 첨부(일반 텍스트)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "사용자 조사 설문" \
  --description "2024년도 사용자 만족도 조사"

# 생성 시 설명 첨부(링크 포함)
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "사용자 조사 설문" \
  --description "2024년도 조사, [자세히 보기](https://example.com)"

# 앱 신원(bot) 사용
lark-cli base +form-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --name "사용자 조사 설문" \
  --as bot
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--name <name>` | 예 | 양식 이름 |
| `--description <string>` | 아니요 | 양식 설명(일반 텍스트 또는 Markdown 링크, 예: `[텍스트](https://example.com)`) |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 출력 형식

| 필드 | 설명 |
|------|------|
| `id` | 새로 생성된 양식 ID |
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

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 대상 `app_token`과 `table_id` 확인
2. 양식 이름과 설명 확인
3. 명령 실행
4. 반환된 `form_id`를 보고. 이후 질문 추가(`+form-questions-create`)에 사용 가능

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
