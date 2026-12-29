# mail +reply-all

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

전체 답장은 다음을 자동 처리한다:
- 원본 메일의 발신자, 원래 To, 원래 Cc를 자동으로 모음
- 자기 자신에게 답장하지 않도록 현재 사용자 주소를 자동 제외
- 스레드 헤더(`In-Reply-To` / `References`)를 자동 유지

> **기본은 임시 보관**: `+reply-all`은 기본적으로 임시 보관 메일로 저장하며 즉시 발송하지 않는다. 즉시 발송하려면 `--confirm-send` 파라미터를 붙인다(사용자가 명확히 확인한 뒤에만 사용).

이 skill에 대응하는 shortcut: `lark-cli mail +reply-all`.

## CRITICAL — 발송 워크플로(반드시 준수)

이 명령은 기본적으로 **임시 보관 메일만 저장**하며 메일을 발송하지 않는다. 전체 답장은 원래의 **모든** 수신자에게 발송되므로, 발송이 필요하면 **반드시** 다음 단계를 따른다:

**Step 1** — 전체 답장 임시 보관 메일 생성(`--confirm-send` 없이):
```bash
lark-cli mail +reply-all --message-id <메일ID> --body '<답장 본문>'
```
→ `draft_id` 반환

**Step 2** — 사용자에게 답장 요약(대상 메일, 답장 내용, 전체 수신자 목록 To/Cc)을 보여 주고 발송 확인을 요청

**Step 3** — 사용자가 명확히 동의하면 해당 임시 보관 메일 발송:
```bash
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<Step 1에서 반환된 draft_id>"}'
```

**Step 1을 건너뛰고 `--confirm-send`를 바로 사용하는 것은 금지한다. 사용자의 명확한 동의 없이 Step 3을 실행하는 것도 금지한다.**

## 명령

```bash
# 전체 답장(기본은 임시 보관) — HTML 권장
lark-cli mail +reply-all --message-id <메일ID> --body '<p><b>완료했습니다</b>. 자세한 내용은 아래를 확인해 주세요.</p>'

# 전체 답장하면서 수신자/참조 추가(임시 보관)
lark-cli mail +reply-all --message-id <메일ID> --body '<p>진행 상황 공유드립니다</p>' --to lead@example.com --cc pm@example.com

# 답장 명단에서 일부 주소 제외(임시 보관)
lark-cli mail +reply-all --message-id <메일ID> --body '<p>위 내용 참고</p>' --remove bot@example.com,noreply@example.com

# 전체 답장하면서 삽입 이미지 넣기(권장: 상대 경로를 바로 쓰면 자동 해석)
lark-cli mail +reply-all --message-id <메일ID> --body '<p>그림 참고: <img src="./logo.png" /></p>'

# 일반 텍스트 전체 답장(내용이 아주 간단할 때만 사용)
lark-cli mail +reply-all --message-id <메일ID> --body '확인했고 처리했습니다.'

# 발송 확정(사용자가 명확히 확인한 뒤에만 사용)
lark-cli mail +reply-all --message-id <메일ID> --body '<p>확인했고 처리했습니다.</p>' --confirm-send

# Dry Run(요청만 출력하고 발송하지 않음)
lark-cli mail +reply-all --message-id <메일ID> --body '테스트' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--message-id <id>` | 예 | 답장할 메일 ID |
| `--body <text>` | 예 | 답장 본문. 서식을 위해 HTML 사용을 권장하며 일반 텍스트도 지원. 답장 본문과 원본 메일 본문으로 HTML을 자동 감지. `--plain-text`로 일반 텍스트 모드를 강제할 수 있다. `<img src="./local.png" />` 상대 경로를 삽입 이미지로 자동 해석(상대 경로만 지원, 절대 경로 미지원) |
| `--from <email>` | 아니요 | 발신자 이메일 주소(EML From 헤더). 별칭(send_as)으로 발송할 때는 별칭 주소로 설정하고 `--mailbox`로 소속 메일함을 지정. 기본값은 기본 메일 주소 |
| `--mailbox <email>` | 아니요 | 임시 보관 메일이 속할 메일함 이메일 주소(기본값은 `--from`, 그다음 `me`로 폴백). 발신자(`--from`)가 메일함과 다를 때 사용. `accessible_mailboxes`로 사용 가능한 메일함 조회 |
| `--to <emails>` | 아니요 | 추가 수신자. 여러 명은 쉼표로 구분(자동 수집 결과에 추가) |
| `--cc <emails>` | 아니요 | 추가 참조. 여러 명은 쉼표로 구분 |
| `--bcc <emails>` | 아니요 | 숨은 참조 이메일. 여러 명은 쉼표로 구분 |
| `--remove <emails>` | 아니요 | 자동 수집 결과에서 제외할 이메일. 여러 개는 쉼표로 구분 |
| `--plain-text` | 아니요 | 일반 텍스트 모드 강제(모든 HTML 자동 감지 무시). `--inline`과 함께 사용할 수 없다 |
| `--attach <paths>` | 아니요 | 첨부 파일 경로. 여러 개는 쉼표로 구분. 상대 경로 |
| `--inline <json>` | 아니요 | 고급 사용법: 삽입 이미지 CID 매핑을 직접 지정. `--body`에서 `<img src="./path" />`를 바로 쓰는 것을 권장(자동 해석). CID 이름을 정확히 제어해야 할 때만 이 파라미터를 사용. 형식: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, body에서 `<img src="cid:mycid">`로 참조. `--plain-text`와 함께 사용할 수 없다 |
| `--signature-id <id>` | 아니요 | 서명 ID. 메일함 서명을 답장 본문과 인용 블록 사이에 붙인다. `mail +signature`로 사용 가능한 서명 확인. `--plain-text`와 함께 사용할 수 없다 |
| `--confirm-send` | 아니요 | 답장 발송 확정(기본은 임시 보관만). 사용자가 명확히 확인한 뒤에만 사용 |
| `--send-time <timestamp>` | 아니요 | 예약 발송 시간. Unix 타임스탬프(초). 최소 현재 시간 + 5분이어야 한다. `--confirm-send`와 함께 쓰면 메일을 예약 발송할 수 있다 |
| `--dry-run` | 아니요 | 요청만 출력하고 실행하지 않음 |

## 반환값

기본(임시 보관 모드):
```json
{
  "ok": true,
  "data": {
    "draft_id": "임시 보관 메일 ID",
    "tip": "draft saved. To send: lark-cli mail user_mailbox.drafts send --params '{...}'"
  }
}
```

`--confirm-send` 모드:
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

### 시나리오 1: 사용자가 "동의한다고 전체 답장해 줘"라고 함(임시 보관 메일만 생성)
```bash
lark-cli mail +reply-all --message-id <메일ID> --body '<p>동의합니다. 문제없습니다.</p>'
```
→ `draft_id`를 반환받고, 전체 답장 임시 보관 메일을 만들었다고 사용자에게 알린다.

### 시나리오 2: 사용자가 "확인했다고 전체 답장해"라고 함(발송 필요)
```bash
# Step 1: 전체 답장 임시 보관 메일 생성
lark-cli mail +reply-all --message-id <메일ID> --body '<p>확인했습니다.</p>'
# → draft_id 반환

# Step 2: 사용자에게 확인 "전체 답장 임시 보관 메일을 만들었습니다: 수신자 alice@, bob@, carol@, 내용 「확인했습니다.」 발송할까요?"

# Step 3: 사용자가 확인하면 발송
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### 시나리오 3: 사용자가 "오후 3시에 확인했다고 전체 답장해 줘"라고 함(예약 발송)
```bash
# Step 1: 전체 답장 임시 보관 메일 생성
lark-cli mail +reply-all --message-id <메일ID> --body '<p>확인했습니다.</p>'
# → draft_id 반환

# Step 2: 사용자에게 확인 "전체 답장 임시 보관 메일을 만들었습니다: 수신자 alice@, bob@, carol@, 내용 「확인했습니다.」 <목표 시간>에 예약 발송. 진행할까요?"

# Step 3: 사용자가 확인하면 예약 발송(send_time은 Unix 타임스탬프이며 최소 현재 시간 + 5분)
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}' --data '{"send_time":"<unix_timestamp>"}'
```

### 시나리오 4: 사용자가 "잠깐, 일단 답장하지 마"라고 함(예약 발송 취소)
```bash
# 예약 발송 취소(취소하면 메일은 임시 보관 메일로 돌아감)
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```
→ 취소에 성공하면 메일이 임시 보관 상태로 돌아가며, 사용자가 다시 편집하거나 나중에 다시 발송할 수 있다.

## 구현 설명

- 자동 수신자 규칙: 원래 발신자는 우선 To에, 원래 To/Cc는 Cc에 넣는다.
- 주소는 중복을 제거한다(대소문자 구분 없음).
- 현재 사용자 주소(enterprise email)를 자동 제외하고 `--remove` 규칙을 추가로 적용한다.
- raw EML로 스레드 헤더를 유지하고 가능한 한 원래 `thread_id`를 재사용한다.

## 발송 후 후속 조치

답장 발송에 성공한 뒤:

**1. 전달 상태 확인**(즉시 발송만 해당 — `--send-time`이 없으면 필수)

반환된 `message_id`로 전달 상태 조회:

```bash
lark-cli mail user_mailbox.messages send_status --params '{"user_mailbox_id":"me","message_id":"<발송 시 반환된 message_id>"}'
```

상태 코드: 1=전달 중, 2=전달 실패 후 재시도, 3=반송, 4=전달 성공, 5=결재 대기, 6=결재 거절. 사용자에게 전달 결과를 간단히 보고하고, 이상 상태는 강조해 알린다.

**1b. 예약 발송(`--send-time` 지정)**

예약 발송은 `message_id`가 즉시 생기지 않으므로, `send_status`는 예약 발송 등록이 성공한 뒤 "발송 대기" 상태를 반환한다. **예약 발송 직후 조회하는 것은 권장하지 않는다**. 예약 발송 시간이 지난 뒤 조회한다.

예약 발송을 취소해야 하면:

```bash
lark-cli mail user_mailbox.drafts cancel_scheduled_send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

**취소하면 메일은 임시 보관 메일로 돌아가며**, 계속 편집하거나 나중에 다시 발송할 수 있다.

**2. 읽음 표시**(선택) — 원본 메일을 읽음으로 표시할지 사용자에게 묻는다. 사용자가 동의하면:

```bash
lark-cli mail user_mailbox.messages batch_modify_message --params '{"user_mailbox_id":"me"}' --data '{"message_ids":["<원본메일ID>"],"remove_label_ids":["UNREAD"]}'
```

## 관련 명령

- `lark-cli mail +reply` — 발신자에게만 답장
- `lark-cli mail +forward` — 메일 전달
- `lark-cli mail user_mailbox.messages get` — 메일 상세 확인
