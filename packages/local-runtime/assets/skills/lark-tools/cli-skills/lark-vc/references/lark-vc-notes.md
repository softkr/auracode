
# vc +notes

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

회의록을 조회한다. 회의 ID, Minutes Token, 일정 이벤트 ID로 회의록 문서, 축어록, AI 요약, 할 일, 챕터를 가져올 수 있다. 읽기 전용 작업.

이 skill에 대응하는 shortcut: `lark-cli vc +notes`.

## 명령

```bash
# 회의 ID로 조회(쉼표로 구분해 일괄 처리 가능, 최대 50개)
lark-cli vc +notes --meeting-ids 69xxxxxxxxxxxxx28
lark-cli vc +notes --meeting-ids 69xxxxxxxxxxxxx28,69xxxxxxxxxxxxx29

# Minutes Token으로 조회(Minutes URL에서 추출)
lark-cli vc +notes --minute-tokens obbxxxxxxxxxxxxxxxxxx
lark-cli vc +notes --minute-tokens obbxxxxxxxxxxxxxxxxxx,obbyyyyyyyyyyyyyyyyyy

# 축어록 출력 디렉터리 지정(--minute-tokens 경로에서만 유효)
lark-cli vc +notes --minute-tokens obbxxxxxxxxxxxxxxxxxx --output-dir ./output
lark-cli vc +notes --minute-tokens obbxxxxxxxxxxxxxxxxxx --overwrite

# 일정 이벤트 ID로 조회(calendar +agenda에서 event_id 확인)
lark-cli vc +notes --calendar-event-ids xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx_0

# 출력 형식
lark-cli vc +notes --meeting-ids 69xxxxxxxxxxxxx28 --format json

# API 호출 미리보기
lark-cli vc +notes --meeting-ids 69xxxxxxxxxxxxx28 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--meeting-ids <ids>` | 셋 중 하나 | 회의 ID, 쉼표로 구분해 일괄 처리 가능 |
| `--minute-tokens <tokens>` | 셋 중 하나 | Minutes Token, 쉼표로 구분해 일괄 처리 가능 |
| `--calendar-event-ids <ids>` | 셋 중 하나 | 일정 이벤트 ID, 쉼표로 구분해 일괄 처리 가능 |
| `--output-dir <dir>` | 아니요 | 축어록 출력 디렉터리(기본값 현재 디렉터리), `--minute-tokens` 경로에서만 유효 |
| `--overwrite` | 아니요 | 기존 축어록 파일 덮어쓰기, `--minute-tokens` 경로에서만 유효 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 핵심 제약

### 1. 세 가지 파라미터는 상호 배타

한 번에 한 가지 입력 방식만 지정할 수 있다. 여러 개를 함께 전달하면 오류가 난다.

### 2. user 신원만 지원

이 명령은 `user` 신원만 지원하며, 사용 전에 `lark-cli auth login`을 완료해야 한다.

### 3. 일괄 처리 상한

한 번에 최대 50개의 ID/Token을 전달할 수 있다.

### 4. 경로별 권한 확인

입력 방식마다 필요한 권한이 다르며, 명령이 해당 경로에 필요한 scope를 자동으로 확인한다:

| 입력 | 필요한 권한 |
|------|---------|
| `--meeting-ids` | `vc:meeting.meetingevent:read`、`vc:note:read` |
| `--minute-tokens` | `vc:note:read`、`minutes:minutes:readonly`、`minutes:minutes.artifacts:read`、`minutes:minutes.transcript:export` |
| `--calendar-event-ids` | `calendar:calendar:read`、`calendar:calendar.event:read`、`vc:meeting.meetingevent:read`、`vc:note:read` |

## 출력 결과

### 회의록 문서가 있을 때

`notes` 배열을 반환하며 각 레코드는 다음을 포함한다:

| 필드 | 설명 |
|------|------|
| `note_doc_token` | **AI 스마트 회의록** 문서 Token — AI가 생성한 요약, 할 일, 챕터 |
| `meeting_notes` | **사용자가 연결한 회의록** 문서 Token 목록 — 사용자가 직접 회의에 연결한 문서(`--calendar-event-ids` 경로에서만 반환) |
| `verbatim_doc_token` | **축어록** 문서 Token — 발언자와 타임스탬프를 포함한 문장 단위 전체 기록 |
| `shared_doc_tokens` | 회의 중 공유 문서 Token 목록 |
| `creator_id` | 생성자 ID |
| `create_time` | 생성 시각(형식화됨) |

> **어떤 token을 선택할까?** 사용자가 "회의록", "요약", "할 일", "회의록 내용"이라고 하면 → `note_doc_token`과 `meeting_notes`(있는 경우)를 반환하세요. 사용자가 "축어록", "전체 기록", "누가 무슨 말을 했는지"라고 하면 → `verbatim_doc_token`을 사용하세요. 의도가 불분명하면 모든 문서 링크를 보여 주어 사용자가 선택하게 하세요.

### minute-tokens 경로의 AI 산출물

`--minute-tokens`로 조회하면 반환되는 `artifacts` 필드에 AI 내장 산출물이 들어 있다:

| 필드 | 설명 |
|------|------|
| `artifacts.summary` | AI 요약(JSON 인라인) |
| `artifacts.todos` | 할 일 항목(JSON 인라인) |
| `artifacts.chapters` | 챕터 요약(JSON 인라인) |
| `artifacts.transcript_file` | 축어록 로컬 파일 경로(`./artifact-<title>/transcript.txt`에 다운로드) |

## 입력 파라미터를 얻는 방법

| 입력 파라미터 | 얻는 방법 |
|---------|---------|
| `meeting_id` | `vc +search`로 과거 회의 검색 → 결과의 `id` 필드 |
| `minute_token` | Minutes URL에서 추출, 예: `https://sample.feishu.cn/minutes/obbyyyyyyyyyyyyyyyyyy` → `obbyyyyyyyyyyyyyyyyyy` |
| `calendar_event_id` | `calendar +agenda`로 일정 조회 → 결과의 `event_id` 필드 |

## 자주 발생하는 오류와 해결

| 오류 현상 | 근본 원인 | 해결 방법 |
|---------|---------|---------|
| `exactly one of ... is required` | 파라미터를 전달하지 않았거나 여러 개를 동시에 전달 | 입력 방식을 하나만 지정 |
| `no notes available for this meeting` | 해당 회의에 회의록이 생성되지 않음 | `--minute-tokens` 경로 시도 |
| `121005 no permission` | 회의 참석자가 아니면 볼 권한이 없음 | `--minute-tokens`로 내장 산출물 대체 사용 |
| `missing required scope(s)` | 권한 부족 | 안내에 따라 `auth login --scope` 실행 |
| `too many IDs` | 일괄 처리 상한 초과 | 나누어 조회, 회당 최대 50개 |

## 안내
- 기본적으로 `--format json` 출력을 사용하세요. 당신은 JSON 데이터 파싱에 더 능숙합니다.
- 파라미터와 요청 구조를 점검할 때는 `--dry-run`을 우선 사용하세요.
- `--meeting-ids`와 `--calendar-event-ids` 경로는 결국 회의록 상세 API를 호출하므로 `vc:note:read` 권한이 필요합니다.
- `--minute-tokens` 경로는 회의록 권한이 없으면 자동으로 대체 동작을 하며 **오류를 내지 않고** 내장 산출물을 로컬에 다운로드합니다.

## 참고

- [lark-vc](../SKILL.md) — 화상 회의 전체 명령
- [lark-vc-search](lark-vc-search.md) — 과거 회의 검색(meeting_id 획득)
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
