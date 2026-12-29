
# vc +search

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

끝난 과거 회의 기록을 검색하며 키워드, 기간, 주최자, 참석자, 회의실 등 여러 조건으로 필터링할 수 있다. 읽기 전용 작업으로 회의 데이터를 수정하지 않는다.

이 skill에 대응하는 shortcut: `lark-cli vc +search`(`POST /open-apis/vc/v1/meetings/search` 호출).

## 대표적인 트리거 표현

다음과 같은 말에는 보통 `vc +search`를 우선 사용하세요:

- 오늘 열렸던 회의
- 오늘 어떤 회의를 했지
- 최근에 어떤 회의에 참석했지
- 이번 주에 내가 한 회의
- 끝난 회의
- 과거 회의 기록

## 명령

```bash
# 키워드 검색
lark-cli vc +search --query "주간 회의"

# 특정 하루에 열린 회의 조회(하루만 조회할 때는 start와 end를 반드시 같은 날로 지정)
lark-cli vc +search --start 2026-03-10 --end 2026-03-10

# 기간으로 검색
lark-cli vc +search --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli vc +search --start 2026-03-10 --end 2026-03-17

# 키워드 + 기간
lark-cli vc +search --query "주간 회의" --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli vc +search --query "주간 회의" --start "2026-03-10T00:00+08:00"
lark-cli vc +search --query "주간 회의" --end "2026-03-17T00:00+08:00"

# 주최자로 필터링(open_id, 쉼표로 구분)
lark-cli vc +search --organizer-ids "ou_a,ou_b"

# 참석자로 필터링(open_id, 쉼표로 구분)
lark-cli vc +search --participant-ids "ou_x,ou_y"

# 회의실로 필터링
lark-cli vc +search --room-ids "123,456"

# 여러 조건을 조합한 조회
lark-cli vc +search --organizer-ids "ou_a" --room-ids "123" --start "2026-03-10T00:00+08:00"

# 페이지네이션 조회
lark-cli vc +search --query "주간 회의" --page-size 15
lark-cli vc +search --query "주간 회의" --page-token "next_page_token"

# 표/읽기 쉬운 형식으로 출력
lark-cli vc +search --query "주간 회의" --format json
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--query <text>` | 아니요 | 검색 키워드 |
| `--start <time>` | 아니요 | 시작 시각(ISO 8601 또는 날짜만) |
| `--end <time>` | 아니요 | 종료 시각(ISO 8601 또는 날짜만) |
| `--organizer-ids <ids>` | 아니요 | 주최자 open_id 목록, 쉼표로 구분 |
| `--participant-ids <ids>` | 아니요 | 참석자 open_id 목록, 쉼표로 구분 |
| `--room-ids <ids>` | 아니요 | 회의실 ID 목록, 쉼표로 구분 |
| `--page-size <n>` | 아니요 | 페이지당 개수, 기본값 `15`, 최대 `30` |
| `--page-token <token>` | 아니요 | 다음 페이지를 가져올 때 쓰는 페이지 표시 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 핵심 제약

### 1. 필터 조건을 하나 이상 지정

모든 파라미터는 선택 사항이지만 `--query`, `--start`, `--end`, `--organizer-ids`, `--participant-ids`, `--room-ids` 중 하나 이상의 필터 조건은 반드시 지정해야 한다.

### 2. 과거 회의만 검색

`vc +search`는 끝난 과거 회의 기록만 검색할 수 있으며 앞으로의 일정 조회용이 아니다. 앞으로의 회의 일정은 [lark-calendar](../../lark-calendar/SKILL.md)로 조회한다.

### 3. user 신원만 지원

이 API는 `user` 신원만 지원한다. 사용 전에 `lark-cli auth login`을 완료하고 `vc:meeting.search:read` 권한이 있어야 한다.

### 4. 페이지네이션 지원

`has_more=true`가 반환되면 응답의 `page_token`을 `--page-token`에 넣어 다음 페이지 결과를 가져온다.

### 5. 날짜 형식 `--end`는 해당일 전체를 포함

`--end`에 날짜만 있는 형식(예: `2026-03-10`)을 주면 CLI는 그날 `00:00:00`이 아니라 `23:59:59`로 해석한다.

즉:

- `--start 2026-03-10 --end 2026-03-10`은 `2026-03-10` 당일만 조회
- `--start 2026-03-10 --end 2026-03-11`은 `2026-03-10`과 `2026-03-11` 이틀을 조회

사용자가 "어제 열렸던 회의", "오늘 열렸던 회의", "특정 날짜에 열렸던 회의"라고 하면 `--end`를 다음 날로 두지 말고 `--start`와 `--end`를 모두 같은 날로 설정하세요.

## 시간 형식

`--start`와 `--end`는 다음 시간 형식을 지원한다:

| 형식 | 예시 | 설명 |
|------|------|------|
| ISO 8601(시간대 포함) | `2026-03-10T14:00:00+08:00` | 권장 |
| ISO 8601(시간대 없음) | `2026-03-10T14:00:00` | 로컬 시간대로 해석 |
| 날짜만 | `2026-03-10` | 일 단위로 해석. `--end`에 쓰면 그날 `23:59:59`를 뜻함 |

## 출력 결과

- 기본 출력은 JSON이며 `items`, `total`, `has_more`, `page_token`을 포함한다.

## Pagination (`has_more` / `page_token`)

- 결과에 `has_more=true`가 있으면 가져올 페이지가 더 있다는 뜻이다.
- 다음 페이지로 넘길 때는 응답의 `page_token`을 `--page-token`에 넣어 다음 조회를 시작한다.
- `--page-size`를 키우면 전체 결과를 받을 수 있다고 가정하지 마세요. 페이지를 순회할 때는 `has_more`와 `page_token`을 기준으로 하세요.
- `total`이 50 미만이면 자동으로 페이지를 넘겨 모든 결과를 가져오고, `total`이 50보다 크면 전체 결과를 가져올지 사용자에게 확인하세요.

```bash
# First page
lark-cli vc +search --query "주간 회의" --page-size 15

# Next page
lark-cli vc +search --query "주간 회의" --page-size 15 --page-token "<PAGE_TOKEN>"
```

## 검색 결과의 다음 단계

검색 결과의 `meeting_id`는 회의록을 이어서 조회할 때 바로 사용할 수 있다:

```bash
# meeting_id로 회의록 가져오기
lark-cli vc +notes --meeting-ids <MEETING_ID>
```

## 자주 발생하는 오류와 해결

| 오류 현상 | 근본 원인 | 해결 방법 |
|---------|---------|---------|
| 명령이 바로 오류를 내며 필터 조건을 요구 | `--query`, 기간, 필터 ID 중 아무것도 전달하지 않음 | 필터 조건을 하나 이상 추가해 재시도 |
| 시간 파라미터 검증 실패 | `--start` 또는 `--end` 형식이 올바르지 않음 | ISO 8601 또는 `YYYY-MM-DD` 사용 |
| 미래 회의가 검색되지 않음 | `vc +search`는 과거 회의만 조회 | [lark-calendar](../../lark-calendar/SKILL.md)로 앞으로의 일정 조회 |
| 권한 부족 | `vc:meeting.search:read` 미승인 | `auth login`으로 승인 완료 |

## 안내
- 반드시 `--format json`으로 출력하세요. 당신은 JSON 데이터 파싱에 더 능숙합니다.
- 파라미터와 요청 구조를 점검할 때는 `--dry-run`을 우선 사용하세요.
- 검색 기간은 최대 1개월입니다. 더 긴 기간의 회의를 검색하려면 1개월 단위로 나누어 여러 번 조회하세요.
- `yesterday`, `today` 같은 상대 시간 리터럴을 쓰지 말고, `2026-03-10`처럼 명확한 날짜로 먼저 변환하세요.

## 참고

- [lark-vc](../SKILL.md) -- 화상 회의 전체 명령
- [lark-vc-notes](lark-vc-notes.md) -- 회의록 가져오기
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
