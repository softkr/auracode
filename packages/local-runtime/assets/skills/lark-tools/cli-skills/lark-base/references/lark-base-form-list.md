# base +form-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 테이블의 모든 양식을 나열한다. 자동으로 페이지를 넘겨 전체 결과를 한 번에 반환한다. 읽기 전용 작업이며 데이터를 수정하지 않는다.

## 명령

```bash
# 지정한 테이블의 모든 양식 나열
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id>

# 표 형식으로 표시
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --format table

# 앱 신원(bot) 사용
lark-cli base +form-list \
  --base-token <base_token> \
  --table-id <table_id> \
  --as bot
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base App token(base_token) |
| `--table-id <id>` | 예 | 테이블 ID |
| `--page-size <n>` | 아니요 | 요청당 페이지 크기, 기본 100, 최대 100 |
| `--format` | 아니요 | 출력 형식: json(기본)\| pretty \| table \| ndjson \| csv |
| `--as` | 아니요 | 신원: user(기본)\| bot |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 출력 형식

각 양식은 다음 필드를 포함한다:

| 필드 | 설명 |
|------|------|
| `id` | 양식 ID(예: `vewX58te9D`) |
| `name` | 양식 이름 |
| `description` | 양식 설명 |

JSON 출력 예시(`--format json`, 기본):

```json
{
  "ok": true,
  "data": {
    "forms": [
      {"id": "vewX58te9D", "name": "사용자 조사 설문", "description": "..."},
      {"id": "form_yyyy",  "name": "제품 피드백 양식",   "description": "..."}
    ],
    "total": 2
  }
}
```

## 안내

- `base_token`은 Base URL에서 확인할 수 있다(`bascnXXXX` 형태)
- `table_id`는 `lark-cli base app.tables list --app-token <token> --params '{"app_token":"<token>"}'`로 얻을 수 있다
- 양식이 없으면 `forms: []` 출력

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
