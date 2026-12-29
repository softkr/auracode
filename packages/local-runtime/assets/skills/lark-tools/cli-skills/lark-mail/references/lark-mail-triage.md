
# mail +triage

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

받은편지함 메일 요약(date / from / subject / message_id)을 확인한다. 빠르게 훑어보고 어떤 메일을 읽을지 정할 때 사용한다.

## 사용법

```bash
# 기본값: 받은편지함 메일(기본 20건, 기본 table 형식)
lark-cli mail +triage

# 받은편지함의 읽지 않은 메일 보기
lark-cli mail +triage --filter '{"folder":"inbox","is_unread":true}'

# 전문 검색
lark-cli mail +triage --query "계약 결재"

# 보낸 사람 / 제목으로 검색
lark-cli mail +triage --filter '{"from":["boss@example.com"],"subject":"분기 보고"}'

# 기간으로 검색(예: "지난주 메일")
lark-cli mail +triage --query "프로젝트 검토" --filter '{"time_range":{"start_time":"2026-03-16T00:00:00+08:00","end_time":"2026-03-22T23:59:59+08:00"}}'

# 폴더 지정
lark-cli mail +triage --filter '{"folder":"sent"}'

# 시스템 라벨(folder 또는 label로 전달 가능, 검색 시 자동으로 folder로 변환)
lark-cli mail +triage --filter '{"folder":"flagged"}'
lark-cli mail +triage --filter '{"label":"important"}'
lark-cli mail +triage --filter '{"label":"重要邮件"}'

# json/data 형식은 jq와 함께 처리 가능
lark-cli mail +triage --format json | jq '.messages[].subject'

# 페이지네이션: 먼저 10건을 가져오고 page_token으로 다음 페이지 조회
lark-cli mail +triage --max 10 --format json
# 출력에 page_token이 포함되며, 다음 요청에 전달
lark-cli mail +triage --page-token 'list:FfccvoqPd...' --max 10 --format json

# --page-size는 --max의 별칭
lark-cli mail +triage --page-size 10
```

## 파라미터

| 파라미터 | 기본값 | 설명 |
|------|------|------|
| `--filter <json>` | — | 필터 조건(아래 필드 설명 참고) |
| `--query <text>` | — | 전문 검색 키워드 |
| `--format <mode>` | `table` | `table` / `json` / `data`(`json`과 `data`는 모두 페이지네이션 정보가 포함된 객체를 출력) |
| `--max <n>` | `20` | 최대 반환 건수(1-400), 내부에서 자동으로 페이지를 나눠 가져옴 |
| `--page-size <n>` | — | `--max`의 별칭으로 의미가 같음. 함께 지정하면 `--page-size`가 우선 |
| `--page-token <token>` | — | 이전 응답이 반환한 페이지 토큰. 전달하면 그 위치부터 이어서 가져옴. 토큰에는 출처 경로를 나타내는 `search:` 또는 `list:` 접두사가 붙으며 섞어 쓸 수 없음 |
| `--labels` | — | table 형식에서 labels 열을 추가로 표시 |
| `--mailbox <id>` | `me` | 메일 주소 |

### `--filter`가 지원하는 필드

| 필드 | 유형 | 설명 |
|------|------|------|
| `folder` | string | 폴더 이름 필터. 시스템 폴더 고정값: `inbox`/`sent`/`draft`/`trash`/`spam`/`archive`/`priority`/`flagged`/`other`/`scheduled`, 사용자 지정 폴더 이름도 지원. 하위 폴더는 `parent_name/child_name` 형식이며 folder list API로 확인 가능 |
| `folder_id` | string | 폴더 ID, `folder`보다 우선. 시스템 값: `INBOX`/`SENT`/`DRAFT`/`TRASH`/`SPAM`/`ARCHIVED`, 사용자 지정 폴더는 숫자 ID |
| `label` | string | 사용자 지정 라벨 이름 필터. 하위 라벨은 `parent_name/child_name` 형식이며 label list API로 확인 가능 |
| `label_id` | string | 라벨 ID, `label`보다 우선. 사용자 지정 라벨은 숫자 ID |
| `is_unread` | boolean | 읽지 않음 여부 |
| `from` | string[] | 보낸 사람 |
| `to` | string[] | 받는 사람 |
| `subject` | string | 제목 키워드 |
| `has_attachment` | boolean | 첨부 파일 유무 |
| `time_range` | object | 기간 `{"start_time":"2026-01-01T00:00:00+08:00","end_time":"..."}` |

> **시스템 라벨 설명**: `IMPORTANT`/`FLAGGED`/`OTHER`는 `folder` 또는 `label`로 전달할 수 있다(중국어 별칭 `重要邮件`/`已加旗标`/`其他邮件`, 검색 이름 `priority`/`flagged`/`other`도 지원). 검색 시에는 folder 필드로, 목록 조회 시에는 label_id로 자동 변환된다. label list API는 이 세 시스템 라벨을 반환하지 않는다.
>
> **⚠️ 주의**: 읽지 않은 메일을 조회할 때는 `"is_unread":true`를 사용하세요.
`mail +triage --print-filter-schema`를 실행하면 전체 필드 설명을 볼 수 있다.

## 출력

### `--format json` / `--format data`

두 형식의 출력은 같으며, 모두 페이지네이션 정보가 포함된 객체다:

```json
{
  "messages": [
    {
      "message_id": "SEU2...",
      "date": "Fri, 21 Mar 2026 11:40:00 +0800",
      "from": "Alice <alice@example.com>",
      "subject": "Weekly update",
      "labels": "INBOX,UNREAD"
    }
  ],
  "count": 20,
  "has_more": true,
  "page_token": "list:FfccvoqPd_loLhtcRx8cx..."
}
```

- `has_more`: 다음 페이지가 있는지 여부
- `page_token`: `--page-token`에 전달하면 다음 페이지를 가져옴. 빈 문자열이면 끝에 도달한 것
- token 접두사 `search:` / `list:`는 출처 API 경로를 나타내며 섞어 쓸 수 없음

### `table` 형식

`page_token` 정보는 stderr에 출력되며, 다음 페이지를 편하게 가져올 수 있도록 `--query`/`--filter` 인자가 자동으로 붙는다:
```text
15 message(s)
next page: mail +triage --query '계약 결재' --page-token 'search:abc123...'
tip: use mail +message --message-id <id> to read full content
```

### 검색 페이지네이션 주의 사항

검색 경로(`--query` 또는 `from`/`to`/`subject` 등의 filter 사용)의 페이지네이션 결과는 **같은 페이지 체인 안에서** 일관된다(중복 없음, 누락 없음). 그러나 `--max` 값을 달리해 따로 시작한 검색은 정렬 순서가 다를 수 있으며, 이는 검색 API의 고유한 동작이다. 목록 경로(`folder`/`label` 필터만 사용)에는 이 제한이 없다.

## 참고

- [lark-mail](../SKILL.md) — 메일 도메인 개요
- [lark-mail-watch](lark-mail-watch.md) — 새 메일 실시간 감시
