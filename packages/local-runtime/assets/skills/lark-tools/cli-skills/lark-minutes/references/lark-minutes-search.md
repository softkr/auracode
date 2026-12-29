# minutes +search

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Minutes 목록을 검색하며 키워드, 소유자, 참석자, 기간 등 여러 조건으로 필터링할 수 있다. 소유자와 참석자는 여러 open\_id를 받을 수 있고, 현재 사용자를 뜻하는 `me`도 받는다. 읽기 전용 작업으로 Minutes 데이터를 수정하지 않는다.

이 skill에 대응하는 shortcut: `lark-cli minutes +search`(`POST /open-apis/minutes/v1/minutes/search` 호출).

## 대표적인 트리거 표현

다음과 같은 말에는 보통 `minutes +search`를 우선 사용하세요:

- 내 Minutes
- 내가 소유한 Minutes
- 내가 참석한 Minutes
- 최근 Minutes
- 특정 키워드의 Minutes
- 특정 기간의 Minutes

## 명령

```bash
# 키워드 검색
lark-cli minutes +search --query "예산 회고"

# 특정 하루의 Minutes 조회(하루만 조회할 때는 start와 end를 같은 날로 모두 지정하는 것을 권장)
lark-cli minutes +search --start 2026-03-10 --end 2026-03-10

# 기간으로 검색
lark-cli minutes +search --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli minutes +search --start 2026-03-10 --end 2026-03-17

# 키워드 + 기간
lark-cli minutes +search --query "예산 회고" --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli minutes +search --query "예산 회고" --start "2026-03-10T00:00+08:00"
lark-cli minutes +search --query "예산 회고" --end "2026-03-17T00:00+08:00"

# 참석자로 필터링(open_id, 쉼표로 구분)
lark-cli minutes +search --participant-ids "ou_x,ou_y"

# 소유자로 필터링(open_id, 쉼표로 구분)
lark-cli minutes +search --owner-ids "ou_owner,ou_owner_2"

# 내가 참석한 Minutes 조회
lark-cli minutes +search --participant-ids "me"

# 내가 소유한 Minutes 조회
lark-cli minutes +search --owner-ids "me"

# 여러 조건을 조합한 조회
lark-cli minutes +search --owner-ids "ou_owner" --participant-ids "ou_x" --start "2026-03-10T00:00+08:00"

# 페이지네이션 조회
lark-cli minutes +search --query "예산 회고" --page-size 20
lark-cli minutes +search --query "예산 회고" --page-size 20 --page-token '<PAGE_TOKEN>'

# 구조화된 JSON으로 출력
lark-cli minutes +search --query "예산 회고" --format json
```

## 파라미터

| 파라미터                        | 필수 | 설명                                   |
| ------------------------- | -- | ------------------------------------ |
| `--query <text>`          | 아니요  | 검색 키워드                                |
| `--owner-ids <ids>`       | 아니요  | 소유자 open\_id 목록, 쉼표로 구분. 현재 사용자를 뜻하는 `me` 사용 가능 |
| `--participant-ids <ids>` | 아니요  | 참석자 open\_id 목록, 쉼표로 구분. 현재 사용자를 뜻하는 `me` 사용 가능 |
| `--start <time>`          | 아니요  | 시작 시각(ISO 8601 또는 날짜만)                  |
| `--end <time>`            | 아니요  | 종료 시각(ISO 8601 또는 날짜만)                  |
| `--page-size <n>`         | 아니요  | 페이지당 개수, 기본값 `15`, 최대 `30`                 |
| `--page-token <token>`    | 아니요  | 다음 페이지 토큰                          |
| `--dry-run`               | 아니요  | API 호출 미리보기, 실행하지 않음                        |

## 핵심 제약

### 1. 필터 조건을 하나 이상 지정

모든 파라미터는 선택 사항이지만 `--query`, `--owner-ids`, `--participant-ids`, `--start`, `--end` 중 하나 이상은 반드시 지정해야 한다.

### 2. user 신원만 지원

이 API는 `user` 신원만 지원한다. 사용 전에 `lark-cli auth login`을 완료하고 `minutes:minutes.search:read` 권한이 있어야 한다.

### 3. `me`는 현재 사용자

`--owner-ids`와 `--participant-ids`에서 현재 로그인한 사용자를 뜻하는 `me`를 쓸 수 있다. 이 값은 로컬에서 현재 사용자의 `open_id`로 해석되므로 자신의 사용자 ID를 먼저 조회할 필요가 없다.
현재 환경에서 사용자 로그인이 완료되지 않았거나 CLI가 현재 사용자의 `open_id`를 해석할 수 없으면, 먼저 `lark-cli auth login`을 실행한 뒤 다시 검색하세요.

### 4. 페이지네이션 지원

`has_more=true`가 반환되면 응답의 `page_token`을 `--page-token`에 넣어 다음 페이지 결과를 가져온다.

### 5. 날짜 형식 `--end`는 해당일 전체를 포함

`--end`에 날짜만 있는 형식(예: `2026-03-10`)을 주면 CLI는 그날 `00:00:00`이 아니라 `23:59:59`로 해석한다.
CLI는 먼저 입력한 로컬 달력 날짜 의미로 해석한 뒤 RFC3339 타임스탬프로 표준화해 API에 보낸다. dry-run이나 요청 본문을 점검할 때 보이는 `Z`로 끝나는 시각은 같은 절대 시점의 UTC 표현이며, "해당일 전체 조회"라는 의미는 바뀌지 않는다.

즉:

- `--start 2026-03-10 --end 2026-03-10`은 `2026-03-10` 당일만 조회
- `--start 2026-03-10 --end 2026-03-11`은 `2026-03-10`과 `2026-03-11` 이틀을 조회

사용자가 "어제 Minutes", "오늘 Minutes", "특정 날짜의 Minutes"라고 하면 `--end`를 다음 날로 두지 말고 `--start`와 `--end`를 모두 같은 날로 설정하세요.

### 6. 회의의 Minutes는 회의부터 찾기

사용자가 특정 회의의 Minutes를 분명히 찾거나 "회의 / 회의하기 / 미팅"과 "Minutes"를 함께 언급하면, Minutes의 기간이나 키워드로 바로 검색하지 말고 먼저 `vc +search`로 회의를 찾은 뒤 필요에 따라 `vc +recording`으로 `minute_token`을 가져오세요.
회의 검색으로 대상 회의를 찾을 수 없거나 사용자가 Minutes 기준 검색을 분명히 요청한 경우에만 `minutes +search`로 대체하세요.

<br />

## 시간 형식

`--start`와 `--end`는 다음 시간 형식을 지원한다:

| 형식             | 예시                          | 설명                                 |
| -------------- | --------------------------- | ---------------------------------- |
| ISO 8601(시간대 포함)  | `2026-03-10T14:00:00+08:00` | 권장                                 |
| ISO 8601(시간대 없음) | `2026-03-10T14:00:00`       | 로컬 시간대로 해석                            |
| 날짜만            | `2026-03-10`                | 일 단위로 해석. `--end`에 쓰면 그날 `23:59:59`를 뜻함 |

## 출력 결과

- 기본 출력에는 `items`, `total`, `has_more`, `page_token`이 포함된다.

## Pagination (`has_more` / `page_token`)

- 결과에 `has_more=true`가 있으면 가져올 페이지가 더 있다는 뜻이다.
- 다음 페이지로 넘길 때는 응답의 `page_token`을 `--page-token`에 넣어 다음 조회를 시작한다.
- `--page-size`를 키우면 전체 결과를 받을 수 있다고 가정하지 마세요. 페이지를 순회할 때는 `has_more`와 `page_token`을 기준으로 하세요.
- `total`이 50 미만이면 자동으로 페이지를 넘겨 모든 결과를 가져오고, `total`이 50보다 크면 전체 결과를 가져올지 사용자에게 확인하세요.

```bash
# First page
lark-cli minutes +search --query "예산 회고" --page-size 20

# Next page
lark-cli minutes +search --query "예산 회고" --page-size 20 --page-token '<PAGE_TOKEN>'
```

## 검색 결과의 다음 단계

검색 결과의 `token`은 `minute_token`으로 바로 사용해 Minutes 산출물을 이어서 조회할 수 있다:
보통은 먼저 검색 결과의 `token`으로 Minutes 기본 정보를 가져와 설명, 링크 등의 메타데이터가 대상과 맞는지 확인하고, 내용을 더 봐야 하면 연결된 회의록 산출물을 이어서 조회한다.

대상 Minutes가 이미 정해졌다면 검색 결과의 `token`을 그대로 재사용해 중복 검색을 피하세요.

```bash
# 먼저 Minutes 메타 정보 조회(제목, 길이, 커버) → 이 skill 사용
lark-cli minutes minutes get --params '{"minute_token": "obcn***************"}'

# Minutes에 연결된 회의록 산출물 조회: 축어록, 요약, 할 일, 챕터 등 → lark-cli vc +notes 사용
lark-cli vc +notes --minute-tokens obcnhijv43vq6bcsl5xasfb2
```

## 자주 발생하는 오류와 해결

| 오류 현상                   | 근본 원인                                                  | 해결 방법                                         |
| ---------------------- | ----------------------------------------------------- | -------------------------------------------- |
| 명령이 바로 오류를 내며 필터 조건을 요구        | `--query`, 기간, 필터 ID 중 아무것도 전달하지 않음                           | 필터 조건을 하나 이상 추가해 재시도                                |
| 시간 파라미터 검증 실패               | `--start` 또는 `--end` 형식이 올바르지 않음                             | ISO 8601 또는 `YYYY-MM-DD` 사용                   |
| `owner-ids` 검증 실패       | 전달한 값이 open\_id도 `me`도 아님. 또는 `me`를 전달했지만 현재 사용자의 open\_id를 해석할 수 없음 | `ou_`로 시작하는 사용자 ID로 바꾸거나 `auth login`을 먼저 완료한 뒤 `me` 전달 |
| `participant-ids` 검증 실패 | 전달한 값이 open\_id도 `me`도 아님. 또는 `me`를 전달했지만 현재 사용자의 open\_id를 해석할 수 없음 | `ou_`로 시작하는 사용자 ID로 바꾸거나 `auth login`을 먼저 완료한 뒤 `me` 전달 |
| 권한 부족                   | `minutes:minutes.search:read` 미승인                     | `auth login`으로 승인 완료                         |

## 안내

- 사용자가 "내 Minutes"라고 하면 우선 `--owner-ids me`로 이해하세요.
- 사용자가 "내가 참석한 Minutes"라고 하면 우선 `--participant-ids me`로 이해하세요.
- 사용자가 "회의 / 미팅 / 회의하기 / 어떤 회의"와 "Minutes"를 함께 언급하면 먼저 회의를 찾고, 대상 회의를 찾을 수 없을 때만 Minutes 검색으로 대체하세요.
- 반드시 `--format json`으로 출력하세요. 당신은 JSON 데이터 파싱에 더 능숙합니다.
- 파라미터와 요청 구조를 점검할 때는 `--dry-run`을 우선 사용하세요.
- 검색 기간은 최대 1개월입니다. 더 긴 기간의 Minutes를 검색하려면 1개월 단위로 나누어 여러 번 조회하세요.

## 참고

- [lark-minutes](../SKILL.md) -- Minutes 관련 명령
- [lark-vc-notes](../../lark-vc/references/lark-vc-notes.md) -- `minute_token`으로 축어록, 요약, 할 일, 챕터 등의 산출물 가져오기
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
- [lark-vc](../../lark-vc/SKILL.md) -- 화상 회의 전체 명령
