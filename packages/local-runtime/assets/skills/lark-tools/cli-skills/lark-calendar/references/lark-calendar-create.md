
# calendar +create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

일정을 만들고 필요에 따라 참석자를 초대한다.

필요한 scopes: ["calendar:calendar.event:create","calendar:calendar.event:update"]

## 권장 명령

```bash
# 일정 생성 + 참석자 초대(ISO 8601 시간)
lark-cli calendar +create \
  --summary "제품 리뷰" \
  --start "2026-03-12T14:00+08:00" \
  --end "2026-03-12T15:00+08:00" \
  --attendee-ids ou_aaa,ou_bbb

# 참석자 없음
lark-cli calendar +create \
  --summary "점심 식사" \
  --start "2026-03-12T12:00+08:00" \
  --end "2026-03-12T13:00+08:00"

# 캘린더 지정
lark-cli calendar +create --summary "..." --start "..." --end "..." \
  --calendar-id cal_xxx
```

파라미터:

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--summary <text>` | 아니요 | 일정 제목. 주의: 제목에 시간, 장소, 인물 정보를 넣지 않는다 |
| `--start <time>` | 예 | 시작 시간(ISO 8601, 예: `2026-03-12T14:00+08:00`) |
| `--end <time>` | 예 | 종료 시간(ISO 8601) |
| `--description <text>` | 아니요 | 일정 상세 설명. 회의 안건, 활동 내용, 유의 사항, 링크 등을 제공한다. summary와 함께 쓰며 현재 일정 정보만 다룬다 |
| `--attendee-ids <id_list>` | 아니요 | 참석자 ID 목록(쉼표 구분). 사용자(`ou_`), 그룹(`oc_`), 회의실(`omm_`)을 지원한다. AI가 추출할 때는 해당 접두사를 반드시 유지한다 |
| `--calendar-id <id>` | 아니요 | 캘린더 ID(생략하면 기본 캘린더 사용) |
| `--rrule <rrule>` | 아니요 | 반복 일정의 반복 규칙. 설정 방식은 rfc5545를 참고한다. **[⚠️주의: 시스템은 COUNT를 전혀 지원하지 않는다. 반복 횟수를 제한해야 하면 반드시 UNTIL로 바꾼다]**. 예시 값: "FREQ=DAILY;INTERVAL=1" |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

> **⚠️ `rrule` 규칙 제한: Lark 캘린더 시스템은 `COUNT` 파라미터를 지원하지 않는다. 반복 횟수 제한 요구가 있으면 반드시 시작 시간과 빈도로 직접 계산해 `UNTIL=<구체적인 날짜>` 형식으로 바꾼다.**
> `attendee_ability: "can_modify_event"`를 자동 설정해 참석자가 서로를 보고 일정을 편집할 수 있다.
> `free_busy_status: "busy"`를 자동 설정해 일정의 바쁨/한가함 상태 기본값은 바쁨이다.
> `reminders: [{"minutes": 5}]`를 자동 설정해 기본적으로 일정 시작 5분 전에 알린다.
> `vchat: {"vc_type": "vc"}`를 자동 설정해 기본적으로 일정에 Lark 화상 회의가 포함된다. 다른 화상 회의 유형이 필요하거나 화상 회의를 빼려면 전체 API 명령을 사용한다.
> 실패 보호: 참석자 추가에 실패하면(예: open_id 오류) CLI가 방금 만든 빈 일정을 자동 삭제한다(롤백, 참석자에게 알림 없음).

## 고급 사용법(전체 API 명령)

`location`(지리적 위치, 회의실 위치 제외), `visibility`(일정 공개 범위), 사용자 지정 `reminders`(알림 설정), 사용자 지정 `attendee_ability`(참석자 권한), 사용자 지정 `free_busy_status`(일정 바쁨/한가함 상태), 참석자의 선택 참석 상태, 종일 일정 같은 고급 파라미터를 설정하려면 전체 API 명령을 사용한다:
**주의**:
- 종일 일정의 시작 날짜와 종료 날짜는 각각 일정이 시작하는 첫날과 끝나는 마지막 날이어야 한다. 하루짜리면 시작 날짜와 종료 날짜가 같다.

```bash
# 1단계: 일정 생성(고급 파라미터 포함)
## 전체 파라미터 정의 확인
lark-cli schema calendar.events.create
## 일정 생성
lark-cli calendar events create --calendar-id primary --data '{
  "summary": "제품 리뷰",
  "description": "이번 주 공유 주제: CLI 아키텍처 설계",
  "start_time": { "timestamp": "1741586400" },
  "end_time": { "timestamp": "1741593600" },
  "location": { "name": "5F-대회의실" },
  "attendee_ability": "can_modify_event",
  "reminders": [{ "minutes": 15 }]
}'

# 2단계: 참석자 추가(1단계에서 반환된 calendar_id와 event_id 사용)
## 전체 파라미터 정의 확인
lark-cli schema calendar.event.attendees.create
## 참석자 추가
lark-cli calendar event.attendees create \
  --calendar-id <CALENDAR_ID> --event-id <EVENT_ID> \
  --data '{"attendees": [{"type": "user", "user_id": "ou_xxx"}]}'

# 선택 3단계(권장): 2단계가 실패하면 빈 일정을 삭제해 롤백
## 전체 파라미터 정의 확인
lark-cli schema calendar.events.delete
## 빈 일정 삭제
lark-cli calendar events delete \
  --calendar-id <CALENDAR_ID> --event-id <EVENT_ID> \
  --params '{"need_notification":false}'

```

> 전체 API 명령의 시간 파라미터는 **Unix 초 문자열**이다(ISO 8601 아님).
> 직접 두 단계로 나눠 실행할 때는 빈 일정이 남지 않도록 "실패 시 롤백 삭제" 3단계를 유지하는 것이 좋다.

## 참석자 유형

| `type` | `user_id` 형식 | 설명 |
|--------|---------------|------|
| `user` | `ou_xxx`(open_id) | Lark 사용자 |
| `group` | `oc_xxx` | Lark 그룹 |
| `resource` | `omm_xxx` | 회의실 |
| `third_party` | 이메일 주소 | 외부 참석자 |

> [!CAUTION]
> 이것은 **쓰기 작업**입니다 -- 실행 전에 반드시 사용자의 의도를 확인하세요.

## 참고

- [lark-calendar](../SKILL.md) -- 캘린더 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
- [lark-calendar-suggestion](lark-calendar-suggestion.md) -- 불명확한 시간이나 일정 기간을 바탕으로 사용 가능한 시간 블록안을 여러 개 추천
