# base +form-questions-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 양식/설문에 질문을 일괄 추가한다.

## 명령

```bash
# 필수 텍스트 질문 하나 추가
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"이름이 무엇인가요?","required":true}]'

# 여러 질문 추가(순서대로 배치)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[
    {"type":"text","title":"이름이 무엇인가요?","required":true},
    {"type":"text","title":"연락처가 무엇인가요?","required":false}
  ]'

# 단일 선택 문항 추가(선택지 포함)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"select","title":"만족도 평가","required":true,"multiple":false,"options":[{"name":"매우 만족","hue":"Green"},{"name":"만족","hue":"Blue"},{"name":"보통","hue":"Yellow"}]}]'

# 평점 문항 추가
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"number","title":"서비스 평점","style":{"type":"rating","icon":"star","min":1,"max":5}}]'
  
# 설명이 있는 질문 추가(일반 텍스트)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"이름","description":"실명을 입력하세요"}]'
# 설명이 있는 질문 추가(링크 포함)
lark-cli base +form-questions-create \
  --base-token <base_token> \
  --table-id <table_id> \
  --form-id <form_id> \
  --questions '[{"type":"text","title":"피드백과 제안","description":"자세한 내용은 [도움말 문서](https://example.com/help)를 확인하세요"}]'  
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--form-id <id>` | 예 | 양식 ID |
| `--questions <json>` | 예 | 질문 JSON 배열, 최대 10개(아래 형식 참고) |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## `--questions` 형식

각 질문 객체는 다음 필드를 지원한다:

| 필드                    | 필수 | 설명 |
|-----------------------|------|------|
| `title`               | **예** | 질문 제목(필드 이름) |
| `type`                | **예** | 문항 유형: `text`, `number`, `select`, `datetime`, `user`, `attachment`, `location` |
| `description`         | 아니요 | 질문 설명(일반 텍스트 또는 Markdown 링크, 예: `[텍스트](https://example.com)`) |
| `required`            | 아니요 | 필수 여부(true/false) |
| `option_display_mode` | 아니요 | 선택지 표시 방식(`select`만 유효): `0`=드롭다운, `1`=세로(기본), `2`=가로 |
| `multiple`            | 아니요 | 다중 선택 여부(`select`/`user` 유형에 유효, bool) |
| `options`             | 아니요 | 선택지 목록(`select`만 유효): `[{"name":"선택지1","hue":"Blue"}]`, hue 선택 가능 값: `Red`/`Orange`/`Yellow`/`Green`/`Blue`/`Purple`/`Gray` |
| `style`               | 아니요 | 필드 스타일 설정(아래 설명 참고) |

### `style` 필드 설명

| 유형 | style 구조 | 설명 |
|------|------|------|
| `text` | `{"type":"plain"}` | type 선택 가능 값: `plain`(일반 텍스트), `phone`(전화), `url`(링크), `email`(이메일), `barcode`(바코드 스캔) |
| `number` | `{"type":"plain","precision":2}` | precision은 소수 자릿수 |
| `number`(평점) | `{"type":"rating","icon":"star","min":1,"max":5}` | icon 선택 가능 값: `star`/`heart`/`thumbsup`/`fire`/`smile`/`lightning`/`flower`/`number` |
| `datetime` | `{"type":"plain","format":"yyyy/MM/dd"}` | format 선택 가능 값: `yyyy/MM/dd`, `yyyy/MM/dd HH:mm`, `MM-dd`, `MM/dd/yyyy`, `dd/MM/yyyy` |

## 출력 형식

생성에 성공한 질문 목록을 반환한다:

```json
{
  "ok": true,
  "data": {
    "items": [
      {"id": "q_001", "title": "이름이 무엇인가요?", "required": true}
    ]
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 먼저 `+form-questions-list`로 기존 질문 확인
2. 추가할 질문 내용 확인
3. 명령을 실행하고 새로 만든 질문 ID 보고

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
