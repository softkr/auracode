
# mail +watch

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

새 메일 이벤트를 실시간으로 감시한다(`mail.user_mailbox.event.message_received_v1`).

**권한 요구 사항:** 앱에 `mail:event`, `mail:user_mailbox.message:readonly` 권한과 필드 권한 `mail:user_mailbox.message.address:read`, `mail:user_mailbox.message.subject:read`, `mail:user_mailbox.message.body:read`가 필요하며, 봇이 이벤트 `mail.user_mailbox.event.message_received_v1`을 구독해야 한다. 필요 시 권한(없으면 신청 안내가 표시됨): `--folders` / `--folder-ids`로 사용자 지정 폴더를 필터링하려면 `mail:user_mailbox.folder:read`, `--labels` / `--label-ids`로 사용자 지정 라벨을 필터링하려면 `mail:user_mailbox.message:modify`가 필요하다.

## 명령

```bash
# 기본값: message 메타데이터를 표로 출력
lark-cli mail +watch

# message 데이터만 출력(jq에 적합)
lark-cli mail +watch --msg-format metadata --format data

# 간략한 메타데이터 출력(message_id / thread_id / folder_id / label_ids / internal_date / message_state)
lark-cli mail +watch --msg-format minimal --format data

# 일반 텍스트 전문 출력
lark-cli mail +watch --msg-format plain_text_full --format data

# 전체 message 출력(본문 관련 필드 포함)
lark-cli mail +watch --msg-format full --format data

# 원본 이벤트 본문 출력
lark-cli mail +watch --msg-format event --format data

# 지정한 메일함 감시
lark-cli mail +watch --mailbox alice@company.com

# 폴더/라벨로 필터링(클라이언트 필터링, 이름 또는 ID 지원)
lark-cli mail +watch --folders '["받은편지함 프로젝트"]' --label-ids '["FLAGGED"]'

# 파일에 쓰기
lark-cli mail +watch --msg-format metadata --output-dir ./mail-events

# 각 --msg-format의 출력 필드 설명 보기(파싱 전에 먼저 실행)
lark-cli mail +watch --print-output-schema
```

## 파라미터

| 파라미터 | 기본값 | 설명 |
|------|------|------|
| `--mailbox <id>` | `me` | 구독 대상 메일함 |
| `--msg-format <mode>` | `metadata` | 출력 모드: `metadata` / `minimal` / `plain_text_full` / `full` / `event` |
| `--format <mode>` | `table` | 출력 스타일: `table` / `json` / `data` |
| `--folder-ids <json-array>` | — | 폴더 ID 필터, 예: `["INBOX","SENT"]` |
| `--folders <json-array>` | — | 폴더 이름 필터(`--folder-ids`와 합집합) |
| `--label-ids <json-array>` | — | 라벨 ID 필터, 예: `["FLAGGED","IMPORTANT"]` |
| `--labels <json-array>` | — | 라벨 이름 필터(`--label-ids`와 합집합) |

> **필터 로직:** `--folder-ids`/`--folders`와 `--label-ids`/`--labels` 사이는 **AND** 관계다. 즉 메일이 지정한 폴더와 라벨에 **동시에** 일치해야 출력된다. 같은 종류의 파라미터 안에서는 **OR** 관계다(하나만 일치해도 됨). 새로 받은 메일에는 보통 시스템 라벨(`UNREAD`, `IMPORTANT` 등)만 있고 사용자 지정 라벨은 자동으로 붙지 않는다.
| `--output-dir <dir>` | — | 이벤트마다 별도의 JSON 파일로 기록 |
| `--print-output-schema` | — | 각 `--msg-format`의 출력 필드 설명 출력(출력을 파싱하기 전에 이 명령을 먼저 실행) |
| `--dry-run` | — | 구독 요청 미리보기만 하고 실제로 연결하지 않음 |

## --msg-format 출력 구조(--format json)

이벤트마다 NDJSON 한 줄로 출력한다.

**`metadata`**(기본값, 분류/알림에 적합)
```json
{"ok":true,"data":{"message":{"message_id":"...","thread_id":"...","subject":"...","head_from":{"name":"Alice","mail_address":"alice@example.com"},"to":[{"name":"Bob","mail_address":"bob@example.com"}],"folder_id":"INBOX","label_ids":["IMPORTANT"],"internal_date":"1742800000000","message_state":1,"body_preview":"Please find attached..."}}}
```

**`minimal`**(ID와 상태만, 읽음/폴더 변경 추적에 적합)
```json
{"ok":true,"data":{"message":{"message_id":"...","thread_id":"...","folder_id":"INBOX","label_ids":["IMPORTANT"],"internal_date":"1742800000000","message_state":1}}}
```

**`plain_text_full`**(metadata 전체 필드 + 일반 텍스트 본문 전체)
```json
{"ok":true,"data":{"message":{"message_id":"...","subject":"...","head_from":{...},"folder_id":"INBOX","label_ids":[...],"body_preview":"...","body_plain_text":"<base64url>"}}}
```

**`event`**(원본 WebSocket 이벤트, API 요청을 보내지 않음, 디버깅에 적합)
```json
{"ok":true,"data":{"header":{"event_id":"abc123","event_type":"mail.user_mailbox.event.message_received_v1","create_time":"1742800000000"},"event":{"message_id":"...","mail_address":"user@example.com"}}}
```

**`full`**(전체 필드, HTML 본문과 첨부 파일 포함)
```json
{"ok":true,"data":{"message":{"message_id":"...","subject":"...","head_from":{...},"body_preview":"...","body_plain_text":"<base64url>","body_html":"<base64url>","attachments":[{"name":"report.pdf","size":102400}]}}}
```

## 참고

- [lark-mail](../SKILL.md) — 메일 도메인 개요
- [lark-mail-triage](lark-mail-triage.md) — 메일 요약 목록
- [lark-event-subscribe](../../lark-event/references/lark-event-subscribe.md) — 범용 이벤트 구독
