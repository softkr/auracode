
# vc +recording

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

meeting_id 또는 calendar_event_id로 해당 minute_token을 조회한다. VC 도메인과 Minutes 도메인을 잇는 다리 명령이다. 읽기 전용 작업.

이 skill에 대응하는 shortcut: `lark-cli vc +recording`.

## 명령

```bash
# 회의 ID로 조회(쉼표로 구분해 일괄 처리 가능, 최대 50개)
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28,69xxxxxxxxxxxxx29

# 일정 이벤트 ID로 조회
lark-cli vc +recording --calendar-event-ids xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx_0

# 출력 형식
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28 --format json

# API 호출 미리보기
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--meeting-ids <ids>` | 둘 중 하나 | 회의 ID, 쉼표로 구분해 일괄 처리 가능 |
| `--calendar-event-ids <ids>` | 둘 중 하나 | 일정 이벤트 ID, 쉼표로 구분해 일괄 처리 가능 |
| `--format <fmt>` | 아니요 | 출력 형식: json (기본값) / pretty / table / ndjson / csv |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 핵심 제약

### 1. 두 파라미터는 상호 배타

한 번에 한 가지 입력 방식만 지정할 수 있다. 함께 전달하면 오류가 난다.

### 2. user 신원만 지원

이 명령은 `user` 신원만 지원하며, 사용 전에 `lark-cli auth login`을 완료해야 한다. user token으로는 권한이 있는 녹화만 조회할 수 있다.

### 3. 일괄 처리 상한

한 번에 최대 50개의 ID를 전달할 수 있다.

### 4. 녹화가 완료되어 있어야 함

녹화 생성이 끝난 뒤에만 조회할 수 있다. 길이가 < 5초인 녹화는 파일이 생성되지 않을 수 있다.

## 출력 결과

`recordings` 배열을 반환하며 각 레코드는 다음을 포함한다:

| 필드 | 설명 |
|------|------|
| `meeting_id` | 회의 ID |
| `calendar_event_id` | 캘린더 이벤트 ID(`--calendar-event-ids` 경로에서만) |
| `minute_token` | 녹화 URL에서 파싱한 Minutes Token |
| `recording_url` | 녹화 URL |
| `duration` | 녹화 길이(밀리초) |
| `error` | 오류 정보(조회 실패 시에만 존재) |

## 입력 파라미터를 얻는 방법

| 입력 파라미터 | 얻는 방법 |
|---------|---------|
| `meeting_id` | `lark-cli vc +search`로 과거 회의를 검색해 결과의 `id` 필드 사용 |
| `calendar_event_id` | `lark-cli calendar +agenda`로 일정을 조회해 결과의 `event_id` 필드 사용 |

## Agent 조합 시나리오

### 시나리오 1: meeting_id를 알고 녹화를 다운로드하려는 경우

```bash
# 1단계: meeting_id로 녹화를 조회해 minute_token 확보
lark-cli vc +recording --meeting-ids xxx

# 2단계: 앞 단계에서 받은 minute_token으로 Minutes 파일 다운로드
lark-cli minutes +download --minute-token <minute_token>
```

### 시나리오 2: meeting_id를 알고 전체 회의록(AI 산출물 포함)을 가져오려는 경우

```bash
# 1단계: meeting_id로 녹화를 조회해 minute_token 확보
lark-cli vc +recording --meeting-ids xxx

# 2단계: 앞 단계에서 받은 minute_token으로 전체 회의록 가져오기
lark-cli vc +notes --minute-tokens <minute_token>
```

### 시나리오 3: 회의를 먼저 검색한 뒤 녹화를 가져와 다운로드

```bash
# 1단계: 과거 회의를 검색해 meeting_ids 확보
lark-cli vc +search --query "주간 회의" --start yesterday

# 2단계: 앞 단계에서 받은 meeting_ids로 녹화를 조회해 minute_tokens 확보
lark-cli vc +recording --meeting-ids <ids>

# 3단계: 그중 하나의 minute_token으로 Minutes 파일 다운로드
lark-cli minutes +download --minute-token <token>
```

### 시나리오 4: 캘린더 이벤트에서 녹화 가져오기

```bash
# 1단계: 캘린더 event_id로 녹화를 조회해 minute_token 확보
lark-cli vc +recording --calendar-event-ids <event_id>

# 2단계: 앞 단계에서 받은 minute_token으로 Minutes 파일 다운로드
lark-cli minutes +download --minute-token <minute_token>
```

## 자주 발생하는 오류와 해결

| 오류 현상 | 근본 원인 | 해결 방법 |
|---------|---------|---------|
| `exactly one of ... is required` | 파라미터를 전달하지 않았거나 여러 개를 동시에 전달 | 입력 방식을 하나만 지정 |
| `no recording available` | 해당 회의에 녹화가 없거나 녹화가 끝나지 않음 | 회의가 종료되었고 녹화를 켰는지 확인 |
| `121005 no permission` | 해당 회의 녹화를 볼 권한이 없음 | 회의 참석자이거나 녹화 권한이 있는지 확인 |
| `124002 recording generating` | 녹화 파일을 아직 생성 중 | 녹화가 완료된 뒤 재시도 |
| `missing required scope(s)` | 권한 부족 | 안내에 따라 `auth login --scope` 실행 |

## 안내

- 기본적으로 `--format json` 출력을 사용하세요. Agent는 JSON 데이터 파싱에 더 능숙합니다.
- 파라미터와 요청 구조를 점검할 때는 `--dry-run`을 우선 사용하세요.
- `minute_token`은 녹화 URL의 마지막 구간에서 파싱한다(`https://meetings.feishu.cn/minutes/{minute_token}`).
- `minute_token`을 얻으면 `minutes +download`나 `vc +notes --minute-tokens`에 바로 전달할 수 있다.

## 참고

- [lark-vc](../SKILL.md) — 화상 회의 전체 명령
- [lark-vc-search](lark-vc-search.md) — 과거 회의 검색(meeting_id 획득)
- [lark-vc-notes](lark-vc-notes.md) — 회의록 가져오기
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
