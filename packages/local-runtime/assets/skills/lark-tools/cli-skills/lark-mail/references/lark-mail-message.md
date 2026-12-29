# mail +message

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

지정한 메일의 전체 내용을 읽는다. 메일 헤더, 본문(일반 텍스트 + 선택적 HTML), 통합 `attachments` 목록(일반 첨부와 삽입 이미지 포함)이 들어 있다.

CLI는 두 단계로 최종 JSON을 만든다:
- 안전한 메일 메타데이터 필드는 그대로 전달
- 본문, 첨부 파일, 보조 필드는 shortcut이 파생

이 skill에 대응하는 shortcut `lark-cli mail +message`의 내부 단계:
1. `GET /open-apis/mail/v1/user_mailboxes/{mailbox}/messages/{message_id}` — 전체 메일 내용 조회

## 명령

```bash
# 메일 한 통 읽기(기본으로 HTML 본문 포함)
lark-cli mail +message --message-id <message-id>

# 일반 텍스트 본문만(더 작은 페이로드, AI 처리에 적합)
lark-cli mail +message --message-id <message-id> --html=false

# 메일함 지정
lark-cli mail +message --mailbox user@example.com --message-id <message-id>

# JSON 출력(스크립트 친화)
lark-cli mail +message --message-id <message-id> --format json

# Dry Run
lark-cli mail +message --message-id <message-id> --dry-run
```

## 파라미터

| 파라미터 | 필수 | 기본값 | 설명 |
|------|------|--------|------|
| `--message-id <id>` | 예 | — | 메일 ID |
| `--mailbox <email>` | 아니요 | 현재 사용자 | 이메일 주소(`user_mailbox_id`) |
| `--html` | 아니요 | true | HTML 본문 반환 여부(`false`는 일반 텍스트만 반환해 대역폭 절감) |
| `--format <mode>` | 아니요 | json | 출력 형식: `json`(기본값) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | 아니요 | — | 요청만 출력하고 실행하지 않음 |

## 반환값

성공하면 `{"ok": true, "data": ...}` 구조를 반환하며, `data` 필드에는 다음이 들어 있다:

```json
{
  "message_id":               "메일 ID",
  "thread_id":                "스레드 ID",
  "smtp_message_id":          "RFC 2822 Message-ID",
  "subject":                  "메일 제목",
  "head_from":                {"mail_address": "alice@example.com", "name": "Alice"},
  "to":                       [{"mail_address": "bob@example.com", "name": "Bob"}],
  "cc":                       [{"mail_address": "carol@example.com", "name": "Carol"}],
  "bcc":                      [],
  "date":                     "Thu, 19 Mar 2026 16:33:02 +0800",
  "in_reply_to":              "<original@domain>",
  "reply_to":                 "reply-to@domain",
  "reply_to_smtp_message_id": "reply-to@domain",
  "references":               ["<a@domain>", "<b@domain>"],
  "internal_date":            "1748000000000",
  "date_formatted":           "2026-03-19 16:33",
  "message_state":            1,
  "message_state_text":       "received",
  "folder_id":                "INBOX",
  "label_ids":                ["UNREAD"],
  "priority_type":            "1",
  "priority_type_text":       "high",
  "security_level": {
    "is_risk": true,
    "risk_banner_level": "DANGER",
    "risk_banner_reason": "UNAUTH_EXTERNAL",
    "is_header_from_external": true,
    "via_domain": "example.com",
    "spam_banner_type": "USER_RULE",
    "spam_user_rule_id": "76180000000025388",
    "spam_banner_info": "blocked.example.com"
  },
  "body_plain_text":          "Hi Bob, ...",
  "body_preview":             "Hi Bob, ...",
  "body_html":                "<html>...</html>",
  "attachments": [
    {
      "id":              "att_xxx",
      "filename":        "report.pdf",
      "attachment_type": 1,
      "is_inline":       false
    },
    {
      "id":           "att_yyy",
      "filename":     "logo.png",
      "content_type": "image/png",
      "is_inline":    true,
      "cid":          "logo@cid"
    }
  ]
}
```

### 필드 설명

> 주의: 구조화된 출력을 얻으려면 `--format json`을 사용한다. 모든 JSON 출력은 `{"ok": true, "data": ...}` 구조로 통일해 감싼다.

| 필드 | 설명 |
|------|------|
| `message_id` | 메일 ID |
| `thread_id` | 스레드 ID |
| `subject` | 메일 제목 |
| `head_from` | 발신자 객체: `{mail_address, name}` |
| `to` | 수신자 목록: `[{mail_address, name}]` |
| `cc` | 참조 목록: `[{mail_address, name}]` |
| `bcc` | 숨은 참조 목록: `[{mail_address, name}]` |
| `date` | EML의 시간(밀리초) |
| `date_formatted` | 읽기 쉬운 발송 시간. 예: `"2026-03-19 16:33"` |
| `smtp_message_id` | RFC 2822를 따르는 SMTP Message-ID |
| `in_reply_to` | In-Reply-To 메일 헤더 |
| `references` | References 메일 헤더. 상위 SMTP message ID 목록 |
| `internal_date` | 생성/수신/발송 시간(밀리초) |
| `message_state` | 메일 상태: `1` = 수신됨, `2` = 발송됨, `3` = 임시 보관 |
| `message_state_text` | `"unknown"` / `"received"` / `"sent"` / `"draft"` |
| `folder_id` | 폴더 ID. 값: `INBOX`, `SENT`, `SPAM`, `ARCHIVED`, `STRANGER` 또는 사용자 지정 폴더 ID |
| `label_ids` | 라벨 ID 목록 |
| `priority_type` | 우선순위 값: `0` = 우선순위 없음, `1` = 높음, `3` = 보통, `5` = 낮음 |
| `priority_type_text` | `"unknown"` / `"high"` / `"normal"` / `"low"` |
| `draft_id` | 임시 보관 메일 ID. 임시 보관 메일 목록 API로 얻을 수 있다 |
| `reply_to` | Reply-To 메일 헤더 |
| `reply_to_smtp_message_id` | Reply-To SMTP Message-ID |
| `body_plain_text` | **LLM이 읽기에 권장하는 본문 필드**. base64url 디코딩과 ANSI 이스케이프 정리를 마친 상태 |
| `body_preview` | 일반 텍스트 본문의 앞 100자. 빠른 미리 보기용 |
| `body_html` | 원본 HTML 본문. `--html=false`이면 생략 |
| `attachments` | 일반 첨부와 삽입 이미지의 통합 목록 |
| `attachments[].id` | 첨부 ID(다운로드 URL API에 사용) |
| `attachments[].filename` | 첨부 파일 이름 |
| `attachments[].content_type` | 첨부 MIME 유형 |
| `attachments[].attachment_type` | 첨부 유형: `1` = 일반 첨부, `2` = 초대용량 첨부 |
| `attachments[].is_inline` | `true` = 삽입 이미지, `false` = 일반 첨부 |
| `attachments[].cid` | 삽입 이미지의 Content-ID(HTML 본문의 `<img src="cid:...">` 참조에 대응) |

### security_level

서버에 해당 메일의 위험 메타데이터가 있을 때 반환한다.

| 필드 | 설명 |
|------|------|
| `is_risk` | 불리언. `true`는 메일이 위험으로 표시됨을 뜻한다 |
| `risk_banner_level` | 위험 등급. 값: `WARNING`, `DANGER`, `INFO` |
| `risk_banner_reason` | 위험 원인. 값: `NO_REASON`, `IMPERSONATE_DOMAIN`(유사 도메인 사칭), `IMPERSONATE_KP_NAME`(주요 인물 이름 사칭), `UNAUTH_EXTERNAL`(인증되지 않은 외부 도메인), `MALICIOUS_URL`, `MALICIOUS_ATTACHMENT`, `PHISHING`, `IMPERSONATE_PARTNER`(협력사 사칭), `EXTERNAL_ENCRYPTION_ATTACHMENT`(외부 암호화 첨부) |
| `is_header_from_external` | 불리언. `true`는 발신자가 외부 도메인임을 뜻한다 |
| `via_domain` | 메일이 대리 발송되었거나 위조된 경우 표시되는 SPF/DKIM 도메인. 예: `"larksuite.com"` |
| `spam_banner_type` | 스팸 원인. 값: `USER_REPORT`(사용자 신고), `USER_BLOCK`(사용자가 차단), `ANTI_SPAM`(시스템이 스팸으로 판정), `USER_RULE`(받은편지함 규칙 일치), `BLOCK_DOMIN`(사용자가 도메인 차단), `BLOCK_ADDRESS`(사용자가 주소 차단) |
| `spam_user_rule_id` | 일치한 받은편지함 규칙 ID |
| `spam_banner_info` | 사용자 차단 목록과 일치한 주소나 도메인. 예: `"larksuite.com"` |

## 유의 사항

- **JSON 출력은 바로 사용할 수 있다** — 기본으로 올바른 UTF-8 JSON을 출력하며, 추가 인코딩 변환 없이 바로 읽을 수 있다.
- JSON 출력의 `body_html`에 있는 `<` / `>`는 `\u003c` / `\u003e`로 표시될 수 있다(JSON 안전 이스케이프이며 내용은 동일. `jq -r`로 복원 가능).
- `mail +message`는 더 이상 기본으로 첨부/이미지 다운로드 URL을 가져오지 않는다. 이렇게 하면 메일 상세 읽기가 더 가벼워지며, 호출자는 필요할 때 URL을 따로 요청할 수 있다.
- 원본 HTML 보기:

```bash
# jq -r이 JSON 이스케이프를 자동 처리해 원본 HTML 출력
lark-cli mail +message --message-id <id> --format json | jq -r '.data.body_html'
```

## 대표 시나리오

### 메일 읽기 → 요약 → 답장

```bash
# 1. 메일 읽기(일반 텍스트만, 더 작은 페이로드)
lark-cli mail +message --message-id <id> --html=false --format json

# 2. LLM이 body_plain_text를 분석해 답장 초안 작성

# 3. 답장 발송
lark-cli mail +reply --message-id <id> --body "..."
```

### 필요할 때 첨부 파일이나 삽입 이미지 다운로드 URL 가져오기

```bash
# 1. 메일을 읽고 .data.attachments[]에서 첨부 ID 얻기
lark-cli mail +message --message-id <id> --format json

# 2. 필요한 ID에 대해서만 다운로드 URL 가져오기
lark-cli schema mail.user_mailbox.message.attachments.download_url
lark-cli mail user_mailbox.message.attachments download_url \
  --params '{"user_mailbox_id":"me","message_id":"<id>","attachment_ids":["att_xxx","att_yyy"]}'
```

일반 첨부와 삽입 이미지는 같은 `user_mailbox.message.attachments download_url` 네이티브 API(shortcut 래퍼 없음)를 사용하며, `attachments[].id`를 전달하면 된다.

## 관련 명령

- `lark-cli mail +thread` — 스레드의 모든 메일 읽기
- `lark-cli mail +reply` — 메일 답장
- `lark-cli mail +forward` — 메일 전달
- `lark-cli mail user_mailbox.message.attachments download_url` — 필요할 때 메일 첨부/이미지 다운로드 URL 가져오기
- `lark-cli mail user_mailbox.messages list` — 받은편지함 메일 목록 조회(`message_id` 획득)
