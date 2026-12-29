# mail +draft-create

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

완전히 새로운 메일 임시 보관 메일을 처음부터 만든다. 수신자, 제목, 본문을 알고 있는 상황에 적합하다.

답장이나 전달 상황에는 이 명령을 쓰지 않는다. 답장과 전달은 전용 shortcut을 사용한다(이들도 기본적으로 임시 보관 메일만 만들고 발송하지 않는다).

기존 임시 보관 메일을 수정하려면 이 명령 대신 `lark-cli mail +draft-edit`를 사용한다.

## 안전 제약

이 명령은 임시 보관 메일을 만든다 — 메일을 **발송하지 않는다**. 사용자는 Lark 메일 UI에서 임시 보관 메일을 미리 보고, 편집하거나 삭제한 뒤 발송할 수 있다. 따라서:

- **메일 내용을 텍스트로 출력한 뒤 확인을 요청하지 마세요.** 사용자가 메일 "초안 작성"/"써 줘"를 요청하면 바로 `+draft-create`를 호출해 Lark 메일함에 임시 보관 메일을 만드세요.
- **수신자를 지정하지 않았으면 `--to`를 생략** — 임시 보관 메일은 수신자 없이 만들어지며, 사용자가 나중에 직접 추가할 수 있다.
- **사용자 요청이 정말 모호할 때만 확인한다**(예: 내용을 여러 가지로 해석할 수 있는 경우).
- 임시 보관 메일 **발송**은 별개의 작업이며 사용자의 명확한 확인이 필요하다.

## 명령

```bash
# HTML 임시 보관 메일 생성(권장)
lark-cli mail +draft-create --to alice@example.com --subject '주간 보고' \
  --body '<p>이번 주 진행 상황:</p><ul><li>A 모듈 완료</li></ul>'

# 수신자 없는 HTML 임시 보관 메일(사용자가 나중에 직접 추가 가능)
lark-cli mail +draft-create --subject '주간 보고' --body '<p>초안 내용</p>'

# 첨부 파일과 삽입 이미지가 있는 HTML 임시 보관 메일(권장: 상대 경로를 바로 쓰면 자동 해석)
lark-cli mail +draft-create --to alice@example.com --subject '미리 보기 이미지' --body '<p>첨부와 그림을 확인하세요: <img src="./logo.png" /></p>' --attach ./report.pdf

# 일반 텍스트 임시 보관 메일(내용이 아주 간단할 때만 사용)
lark-cli mail +draft-create --to alice@example.com --subject '간단 알림' --body '확인했습니다, 감사합니다'

# Dry Run(요청만 출력하고 실행하지 않음)
lark-cli mail +draft-create --to alice@example.com --subject '테스트' --body 'test' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--to <emails>` | 아니요 | 전체 수신자 목록. 여러 명은 쉼표로 구분. `Alice <alice@example.com>` 형식 지원. 생략하면 수신자 없는 임시 보관 메일이 된다(나중에 `+draft-edit`로 추가 가능) |
| `--subject <text>` | 예 | 임시 보관 메일 제목 |
| `--body <text>` | 예 | 메일 본문. 서식을 위해 HTML 사용을 권장하며, 일반 텍스트도 지원(자동 감지). `--plain-text`로 일반 텍스트 모드를 강제할 수 있다. `<img src="./local.png" />` 상대 경로를 삽입 이미지로 자동 해석(상대 경로만 지원, 절대 경로 미지원) |
| `--from <email>` | 아니요 | 발신자 이메일 주소(EML From 헤더). 별칭(send_as)으로 발송할 때는 별칭 주소로 설정하고 `--mailbox`로 소속 메일함을 지정한다. 생략하면 기본 메일 주소 사용 |
| `--mailbox <email>` | 아니요 | 임시 보관 메일이 속할 메일함 이메일 주소(기본값은 `--from`, 그다음 `me`로 폴백). 별칭이나 send_as 주소로 발송할 때처럼 발신자(`--from`)가 메일함과 다를 때 사용. `accessible_mailboxes`로 사용 가능한 메일함 조회 |
| `--cc <emails>` | 아니요 | 전체 참조 목록. 여러 명은 쉼표로 구분 |
| `--bcc <emails>` | 아니요 | 전체 숨은 참조 목록. 여러 명은 쉼표로 구분 |
| `--plain-text` | 아니요 | 일반 텍스트 모드 강제(HTML 자동 감지 무시). `--inline`과 함께 사용할 수 없다 |
| `--attach <paths>` | 아니요 | 일반 첨부 파일 경로. 여러 개는 쉼표로 구분. 상대 경로 |
| `--inline <json>` | 아니요 | 고급 사용법: 삽입 이미지 CID 매핑을 직접 지정. `--body`에서 `<img src="./path" />`를 바로 쓰는 것을 권장(자동 해석). CID 이름을 정확히 제어해야 할 때만 이 파라미터를 사용. 형식: `'[{"cid":"mycid","file_path":"./logo.png"}]'`, body에서 `<img src="cid:mycid">`로 참조. `--plain-text`와 함께 사용할 수 없다 |
| `--signature-id <id>` | 아니요 | 서명 ID. 메일함 서명을 본문 끝에 붙인다. `mail +signature`로 사용 가능한 서명 확인. `--plain-text`와 함께 사용할 수 없다 |
| `--format <mode>` | 아니요 | 출력 형식: `json`(기본값) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | 아니요 | 요청만 출력하고 실행하지 않음 |

## 반환값

성공 시:

```json
{
  "ok": true,
  "data": {
    "draft_id": "임시 보관 메일 ID"
  }
}
```

## 대표 시나리오

### 새 메일 작성 → 임시 보관 메일 생성 → 미리 보기 → 발송

```bash
# 1. 임시 보관 메일 생성
lark-cli mail +draft-create --to alice@example.com --subject 'Q1 보고서' --body '첨부한 보고서를 확인해 주세요.' --attach ./q1-report.pdf --format json

# 2. Lark 메일 UI에서 임시 보관 메일을 미리 보거나 API로 조회:
lark-cli mail user_mailbox.drafts get --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'

# 3. 임시 보관 메일 발송
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### 삽입 이미지가 있는 HTML 임시 보관 메일 생성

> **권장 방식:** `--body` HTML에서 `<img src="./logo.png" />`(상대 경로)를 바로 쓰면, 시스템이 MIME 삽입 파트를 자동으로 만들고 `cid:` 참조로 바꾼다. 상대 경로(예: `./logo.png`)만 지원하며 절대 경로(예: `/tmp/logo.png`)는 지원하지 않는다.

```bash
# 권장: 상대 경로를 바로 쓰면 삽입 이미지로 자동 해석
lark-cli mail +draft-create \
  --to alice@example.com \
  --subject '소식지' \
  --body '<h1>안녕하세요</h1><img src="./banner.png" />'

# 고급 사용법: CID 직접 지정(CID는 고유 식별자이며 임의의 16진수 문자열 사용 가능)
lark-cli mail +draft-create \
  --to alice@example.com \
  --subject '소식지' \
  --body '<h1>안녕하세요</h1><img src="cid:c7d8e9f0a1b2c3d4e5f6">' \
  --inline '[{"cid":"c7d8e9f0a1b2c3d4e5f6","file_path":"./banner.png"}]'
```

## 관련 명령

- `lark-cli mail +draft-edit` — 기존 임시 보관 메일 편집
- `lark-cli mail user_mailbox.drafts send` — 기존 임시 보관 메일 발송
- `lark-cli mail user_mailbox.drafts get` — 임시 보관 메일 내용 조회
- `lark-cli mail +reply` / `+reply-all` / `+forward` — 답장/전달 임시 보관 메일 생성(기본), 또는 `--confirm-send`를 붙여 발송
