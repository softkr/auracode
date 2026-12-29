# mail +messages

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

쉼표로 구분한 `message_id` 목록을 전달해 여러 메일의 전체 내용을 한 번에 읽는다.

이 shortcut은 `mail +message`의 일괄 버전이다. 반환되는 각 `messages[]` 항목은 `+message`와 같은 정규화 구조를 사용한다: 안전한 메타데이터 필드는 그대로 전달하고, 본문과 보조 필드는 shortcut이 파생한다.

네이티브 `mail user_mailbox.messages batch_get` API보다 이 shortcut을 우선 사용한다. 이유:
- 본문 필드가 base64url 디코딩되어 있다
- 메일마다 출력 구조가 정규화되어 있다
- 사용할 수 없는 message ID를 명시적으로 나열한다

이 skill에 대응하는 shortcut `lark-cli mail +messages`의 내부 단계:
1. `POST /open-apis/mail/v1/user_mailboxes/{mailbox}/messages/batch_get` — 메일 일괄 조회
2. 반환된 각 메일에 `+message`와 같은 규칙을 적용해 정규화 출력

## 명령

```bash
# 여러 메일 읽기(기본으로 HTML 본문 포함)
lark-cli mail +messages --message-ids <id1>,<id2>,<id3>

# 일반 텍스트 본문만(더 작은 페이로드, AI 처리에 적합)
lark-cli mail +messages --message-ids <id1>,<id2>,<id3> --html=false

# 메일함 지정
lark-cli mail +messages --mailbox user@example.com --message-ids <id1>,<id2>

# JSON 출력
lark-cli mail +messages --message-ids <id1>,<id2> --format json

# Dry Run
lark-cli mail +messages --message-ids <id1>,<id2> --dry-run
```

## 파라미터

| 파라미터 | 필수 | 기본값 | 설명 |
|------|------|--------|------|
| `--message-ids <id1,id2,...>` | 예 | — | 쉼표로 구분한 메일 ID 목록 |
| `--mailbox <email>` | 아니요 | 현재 사용자 | 이메일 주소(`user_mailbox_id`) |
| `--html` | 아니요 | true | HTML 본문 반환 여부(`false`는 일반 텍스트만 반환해 대역폭 절감) |
| `--format <mode>` | 아니요 | json | 출력 형식: `json`(기본값) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | 아니요 | — | 요청만 출력하고 실행하지 않음 |

## 반환값

성공하면 `{"ok": true, "data": ...}` 구조를 반환하며, `data` 필드에는 다음이 들어 있다:

```json
{
  "messages": [
    { "...+message 출력 구조와 동일..." }
  ],
  "total": 1,
  "unavailable_message_ids": ["msg-2"]
}
```

최상위 필드:

| 필드 | 설명 |
|------|------|
| `messages` | 반환된 메일 목록. 순서는 요청한 `--message-ids`와 같으며, API가 반환하지 않은 ID는 제외 |
| `total` | 성공적으로 반환된 메일 수 |
| `unavailable_message_ids` | 요청했지만 Mail API가 상세를 반환하지 않은 ID 목록 |

각 `messages[]` 항목은 [`mail +message`](./lark-mail-message.md#반환값)와 같은 구조를 사용한다. 전체 필드 목록은 [`+message` 필드 설명](./lark-mail-message.md#필드-설명)과 [`+message` security_level](./lark-mail-message.md#security_level)을 참고한다.

> 주의: 구조화된 출력을 얻으려면 `--format json`을 사용한다. 모든 JSON 출력은 `{"ok": true, "data": ...}` 구조로 통일해 감싼다.

## 유의 사항

- **JSON 출력은 바로 사용할 수 있으며**, 추가 인코딩 변환 없이 바로 읽을 수 있다.
- 메일 한 통만 읽으면 될 때는 `+message`를 사용한다.
- `--message-ids`에는 고정 상한이 없다. shortcut이 내부에서 큰 목록을 여러 번의 일괄 API 호출로 자동 분할한다.
- JSON 출력의 `messages[].body_html`에 있는 `<` / `>`는 `\u003c` / `\u003e`로 표시될 수 있다(JSON 안전 이스케이프이며 내용은 동일. `jq -r`로 복원 가능).
- `mail +messages`는 첨부 메타데이터만 반환한다. 이후 단계에서 다운로드 URL이 필요하면 특정 `message_id`와 `attachment_ids`로 네이티브 첨부 URL API를 호출한다.
- `+message`와 마찬가지로 일반 첨부와 삽입 이미지는 모두 `messages[].attachments[]`에 있으며, 같은 `user_mailbox.message.attachments download_url` API를 사용한다.

## 대표 시나리오

### 알고 있는 여러 메일 일괄 요약

```bash
# 여러 메일을 한 번에 읽기
lark-cli mail +messages --message-ids <id1>,<id2>,<id3> --html=false --format json

# LLM이 .data.messages[].body_plain_text를 분석해 그룹별 요약 생성
```

### 여러 메일 내용을 비교한 뒤 결정

```bash
# 여러 메일의 정규화 출력 가져오기
lark-cli mail +messages --message-ids <id1>,<id2> --html=false --format json

# subject/from/body_preview 또는 body_plain_text를 검토해 의도와 다음 작업 비교
```

## 관련 명령

- `lark-cli mail +message` — 메일 한 통 읽기
- `lark-cli mail +thread` — 스레드의 모든 메일 읽기
- `lark-cli mail +reply` — 메일 답장
- `lark-cli mail +forward` — 메일 전달
- `lark-cli mail user_mailbox.message.attachments download_url` — 필요할 때 메일 첨부/이미지 다운로드 URL 가져오기
