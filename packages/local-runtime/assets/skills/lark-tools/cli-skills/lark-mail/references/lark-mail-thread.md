# mail +thread

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

지정한 대화의 모든 메일을 발송 시각 오름차순으로 읽는다. 각 메일의 구조는 `+message`와 같다.

구현상 각 `messages[]` 항목은 `mail +message`와 같은 방식으로 구성된다: 보안 메타데이터 필드는 그대로 전달하고, 본문/첨부 보조 필드는 shortcut이 파생한다. 각 메일은 일반 첨부와 인라인 이미지를 모두 담는 통합 `attachments[]` 목록을 사용한다.

이 skill에 대응하는 shortcut `lark-cli mail +thread`는 내부적으로 다음을 호출한다:
- `GET /open-apis/mail/v1/user_mailboxes/{mailbox}/threads/{thread_id}` — 대화의 모든 메일 전체 내용 조회

## 명령

```bash
# 전체 대화 읽기
lark-cli mail +thread --thread-id <thread-id>

# 일반 텍스트 본문만(더 작은 페이로드, AI 처리에 적합)
lark-cli mail +thread --thread-id <thread-id> --html=false

# 메일함 지정
lark-cli mail +thread --mailbox user@example.com --thread-id <thread-id>

# JSON 출력
lark-cli mail +thread --thread-id <thread-id> --format json

# Dry Run
lark-cli mail +thread --thread-id <thread-id> --dry-run
```

## 파라미터

| 파라미터 | 필수 | 기본값 | 설명 |
|------|------|--------|------|
| `--thread-id <id>` | 예 | — | 대화 ID(`thread_id`) |
| `--mailbox <email>` | 아니요 | 현재 사용자 | 이메일 주소(`user_mailbox_id`) |
| `--html` | 아니요 | true | HTML 본문 반환 여부(`false`는 일반 텍스트만 반환해 대역폭 절감) |
| `--format <mode>` | 아니요 | json | 출력 형식: `json`(기본값) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | 아니요 | — | 요청만 출력하고 실행하지 않음 |

## 반환값

성공하면 `{"ok": true, "data": ...}` 구조를 반환하며, `data` 필드에는 다음이 들어 있다:

```json
{
  "thread_id":     "대화 ID",
  "message_count": 2,
  "messages": [
    { "...+message 출력 구조와 동일(가장 오래된 것부터)..." },
    { "......" }
  ]
}
```

최상위 필드:

| 필드 | 설명 |
|------|------|
| `thread_id` | `--thread-id`로 요청한 대화 ID |
| `message_count` | 성공적으로 가져온 메일 수 |
| `messages` | `internal_date` 오름차순 메일 목록(가장 오래된 것부터) |

각 `messages[]` 항목은 [`mail +message`](./lark-mail-message.md#반환값)와 같은 구조를 사용한다. 전체 필드 목록은 [`+message` 필드 설명](./lark-mail-message.md#필드-설명)과 [`+message` security_level](./lark-mail-message.md#security_level)을 참고한다.

> 주의: 구조화된 출력을 얻으려면 `--format json`을 사용한다. 모든 JSON 출력은 `{"ok": true, "data": ...}` 구조로 통일해 감싼다.

## 유의 사항

- **JSON 출력은 바로 사용할 수 있으며**, 추가 인코딩 변환 없이 바로 읽을 수 있다.
- JSON 출력의 `messages[].body_html`에 있는 `<` / `>`는 `\u003c` / `\u003e`로 표시될 수 있다(JSON 안전 이스케이프이며 내용은 동일. `jq -r`로 복원 가능).
- `mail +thread`는 더 이상 대화를 읽을 때 첨부/이미지 다운로드 URL을 가져오지 않는다. 이후 단계에서 URL이 필요하면 해당 `message_id`와 `attachment_ids`로 네이티브 첨부 URL API를 호출한다.
- `+message`와 마찬가지로 일반 첨부와 삽입 이미지는 모두 `messages[].attachments[]`에 있으며, 같은 `user_mailbox.message.attachments download_url` API를 사용한다.
- 특정 메일의 원본 HTML 보기:

```bash
lark-cli mail +thread --thread-id <thread_id> --format json | jq -r '.data.messages[0].body_html'
```

## 대표 시나리오

### 대화 타임라인 보기 → 요약 생성

```bash
# 1. 특정 메일에서 thread_id 가져오기
lark-cli mail +message --message-id <id> --html=false --format json | jq '.data.thread_id'

# 2. 전체 대화 읽기(일반 텍스트만)
lark-cli mail +thread --thread-id <thread_id> --html=false --format json

# 3. LLM이 messages[].body_plain_text를 분석해 대화 요약 생성
```

### 대화의 최신 메일에 답장

```bash
# 최신 메일의 message_id 가져오기
lark-cli mail +thread --thread-id <thread_id> --html=false --format json | \
  jq '.data.messages[-1].message_id'

# 답장
lark-cli mail +reply --message-id <last_message_id> --body "..."
```

## 관련 명령

- `lark-cli mail +message` — 메일 한 통 읽기
- `lark-cli mail +reply` — 메일 답장
- `lark-cli mail +forward` — 메일 전달
- `lark-cli mail user_mailbox.message.attachments download_url` — 필요할 때 메일 첨부/이미지 다운로드 URL 가져오기
- `lark-cli mail user_mailbox.messages list` — 받은편지함 메일 나열(`thread_id` 확인)
