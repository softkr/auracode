# mail +send

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

새 메일을 보낸다. 지원 항목:
- 일반 텍스트 또는 HTML 본문
- 참조/숨은 참조
- 로컬 파일 첨부(`--attach`)
- 인라인 이미지(`--inline`, CID는 임의 문자열 사용 가능)

이 skill에 대응하는 shortcut: `lark-cli mail +send`.

## CRITICAL — 발송 워크플로(반드시 준수)

이 명령은 기본적으로 **임시 보관 메일만 저장**하며 메일을 발송하지 않는다. 발송이 필요하면 **반드시** 다음 단계를 따른다:

**Step 1** — 임시 보관 메일을 만듭니다(`--confirm-send` 없이):
```bash
lark-cli mail +send --to <수신자> --subject '<제목>' --body '<본문>'
```
→ `draft_id` 반환

**Step 2** — 사용자에게 메일 요약(수신자, 제목, 본문 미리보기)을 보여 주고 발송 확인을 요청하세요

**Step 3** — 사용자가 명확히 동의하면 해당 임시 보관 메일 발송:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<Step 1에서 반환된 draft_id>"}'
```

**Step 1을 건너뛰고 `--confirm-send`를 바로 사용하는 것은 금지한다. 사용자의 명확한 동의 없이 Step 3을 실행하는 것도 금지한다.**

## 명령

```bash
# 임시 보관함에 저장(기본 동작, 발송하지 않음) — HTML 형식 권장
lark-cli mail +send --to alice@example.com --subject '주간 보고' \
  --body '<p>이번 주 진행 상황:</p><ul><li>A 모듈 완료</li><li>bug 3개 수정</li></ul>'

# 임시 보관함에 저장하고 참조 추가
lark-cli mail +send --to alice@example.com --cc bob@example.com --subject '상태 업데이트' --body '<b>완료했습니다</b>'

# 발송 확인(사용자가 명확히 확인한 뒤에만 사용)
lark-cli mail +send --to alice@example.com --subject '주간 보고' \
  --body '<p>이번 주 진행 상황은 다음과 같습니다...</p>' --confirm-send

# 첨부 파일이 있는 임시 보관 메일 저장
lark-cli mail +send --to alice@example.com --subject '확인 부탁드립니다' --body '<p>첨부 파일을 확인해 주세요</p>' --attach ./report.pdf,./logs.zip

# 인라인 이미지가 있는 임시 보관 메일 저장(권장: 상대 경로를 그대로 쓰면 자동 해석)
lark-cli mail +send --to alice@example.com --subject '미리보기 이미지' --body '<img src="./logo.png" />'

# 일반 텍스트 메일(내용이 아주 간단할 때만 사용)
lark-cli mail +send --to alice@example.com --subject '확인' --body '받았습니다, 감사합니다'

# Dry Run(요청만 출력하고 실행하지 않음)
lark-cli mail +send --to alice@example.com --subject '테스트' --body '<p>test</p>' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--to <emails>` | 예 | 수신자 이메일. 여러 명은 쉼표로 구분 |
| `--subject <text>` | 예 | 메일 제목 |
| `--body <text>` | 예 | 메일 본문. 서식을 위해 HTML 사용을 권장하며, 일반 텍스트도 지원(자동 감지). `--plain-text`로 일반 텍스트 모드를 강제할 수 있다. `<img src="./local.png" />` 상대 경로를 삽입 이미지로 자동 해석(상대 경로만 지원, 절대 경로 미지원) |
| `--from <email>` | 아니요 | 발신자 이메일 주소(EML From 헤더). 별칭(send_as)으로 발송할 때는 별칭 주소로 설정하고 `--mailbox`로 소속 메일함을 지정. 기본값은 기본 메일 주소 |
| `--mailbox <email>` | 아니요 | 임시 보관 메일이 속할 메일함 이메일 주소(기본값은 `--from`, 그다음 `me`로 폴백). 발신자(`--from`)가 메일함과 다를 때 사용. `accessible_mailboxes`로 사용 가능한 메일함 조회 |
| `--cc <emails>` | 아니요 | 참조 이메일. 여러 명은 쉼표로 구분 |
| `--bcc <emails>` | 아니요 | 숨은 참조 이메일. 여러 명은 쉼표로 구분 |
| `--plain-text` | 아니요 | 일반 텍스트 모드 강제(HTML 자동 감지 무시). `--inline`과 함께 사용할 수 없다 |
| `--attach <paths>` | 아니요 | 첨부 파일 경로. 여러 개는 쉼표로 구분. 상대 경로 |
| `--inline <json>` | 아니요 | 고급 사용법: 삽입 이미지 CID 매핑을 직접 지정. `--body`에서 `<img src="./path" />`를 바로 쓰는 것을 권장(자동 해석). CID 이름을 정확히 제어해야 할 때만 이 파라미터를 사용. 형식: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, body에서 `<img src="cid:mycid">`로 참조. `--plain-text`와 함께 사용할 수 없다 |
| `--signature-id <id>` | 아니요 | 서명 ID. 메일함 서명을 본문 끝에 붙인다. `mail +signature`로 사용 가능한 서명 확인. `--plain-text`와 함께 사용할 수 없다 |
| `--confirm-send` | 아니요 | 메일 발송 확인(기본값은 임시 보관함 저장만). 사용자가 수신자와 내용을 명확히 확인한 뒤에만 사용 |
| `--send-time <timestamp>` | 아니요 | 예약 발송 시간. Unix 타임스탬프(초). 최소 현재 시간 + 5분이어야 한다. `--confirm-send`와 함께 쓰면 메일을 예약 발송할 수 있다 |
| `--dry-run` | 아니요 | 요청만 출력하고 실행하지 않음 |

## 반환값

**임시 보관 모드(기본값):**

```json
{
  "ok": true,
  "data": {
    "draft_id": "임시 보관 메일 ID",
    "tip": "draft saved. To send: lark-cli mail user_mailbox.drafts send --params '{...}'"
  }
}
```

**발송 모드(`--confirm-send`):**

```json
{
  "ok": true,
  "data": {
    "message_id": "메일 ID",
    "thread_id":  "스레드 ID"
  }
}
```

## 대표 시나리오

### 시나리오 1: 사용자가 "Alice에게 보낼 메일 하나 써 줘"라고 말함(임시 보관 메일만 생성)
```bash
lark-cli mail +send --to alice@example.com --subject '주간 보고' --body '<p>이번 주 진행 상황은 다음과 같습니다...</p>'
```
→ `draft_id`가 반환되면 임시 보관 메일이 생성되었으며 Lark 메일 UI에서 미리 보고 편집할 수 있다고 사용자에게 알리세요.

### 시나리오 2: 사용자가 "Alice에게 받았다고 메일 보내 줘"라고 말함(발송 필요)
```bash
# Step 1: 임시 보관 메일 생성
lark-cli mail +send --to alice@example.com --subject '수신 확인' --body '<p>잘 받았습니다, 감사합니다!</p>'
# → draft_id 반환

# Step 2: 사용자에게 확인 "메일 임시 보관본을 만들었습니다: 수신자 alice@example.com, 제목 「수신 확인」. 발송할까요?"

# Step 3: 사용자가 확인하면 발송
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### 시나리오 3: 사용자가 "오후 3시에 Alice에게 주간 보고 메일 보내 줘"라고 말함(예약 발송)
```bash
# Step 1: 임시 보관 메일 생성(예약 발송도 임시 보관 절차를 따름)
lark-cli mail +send --to alice@example.com --subject '주간 보고' --body '<p>이번 주 진행 상황은 다음과 같습니다...</p>'
# → draft_id 반환

# Step 2: 사용자에게 확인 "메일 임시 보관본을 만들었습니다: 수신자 alice@example.com, 제목 「주간 보고」, <목표 시각>에 예약 발송합니다. 진행할까요?"

# Step 3: 사용자가 확인하면 예약 발송(send_time은 Unix 타임스탬프이며 최소 현재 시간 + 5분)
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}' --data '{"send_time":"<unix_timestamp>"}'
```

### 시나리오 4: 사용자가 "잠깐, 그 메일 아직 보내지 마"라고 말함(예약 발송 취소)
```bash
# 예약 발송 취소(취소하면 메일은 임시 보관 메일로 돌아감)
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```
→ 취소에 성공하면 메일이 임시 보관 상태로 돌아가며, 사용자가 다시 편집하거나 나중에 다시 발송할 수 있다.

## 발송 후 후속 조치

### 즉시 발송(`--send-time` 없음)

메일 발송에 성공하면(`message_id` 수신) **반드시** `send_status`를 호출해 전달 상태를 조회하세요:

```bash
lark-cli mail user_mailbox.messages send_status --params '{"user_mailbox_id":"me","message_id":"<발송 시 반환된 message_id>"}'
```

상태 코드: 1=전달 중, 2=전달 실패 후 재시도, 3=반송, 4=전달 성공, 5=결재 대기, 6=결재 거부. 수신자별 전달 결과를 사용자에게 간략히 보고하고, 비정상 상태는 강조해서 알리세요.

### 예약 발송(`--send-time` 지정)

예약 발송은 `message_id`가 즉시 생성되지 않으므로, 예약에 성공한 뒤 `send_status`는 "발송 대기" 상태를 반환한다. **예약 직후 바로 조회하는 것은 권장하지 않는다**. 예약한 발송 시각 이후에 전달 상태를 조회할 수 있다.

예약 발송을 취소하려면 예정 시각 전에 취소 API를 호출한다:

```bash
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

**취소하면 메일은 임시 보관 메일로 돌아가며**, 계속 편집하거나 나중에 다시 발송할 수 있다.

## 구현 설명

- EML 빌더로 전체 MIME 메일을 만들고 base64url로 인코딩해 보낸다.
- `--attach`는 일반 첨부 파일로 추가한다. 상대 경로.
- `--inline`은 JSON 배열을 받으며, 각 항목에 `cid`(고유 식별자, 임의의 16진수 문자열 가능)와 `file_path`(상대 경로)를 지정해야 하고 inline part로 메일에 삽입된다.

## 관련 명령

- `lark-cli mail +reply` — 메일 답장
- `lark-cli mail +reply-all` — 전체 답장
- `lark-cli mail +forward` — 메일 전달
- `lark-cli mail user_mailbox.messages list` — 메일 목록 조회
