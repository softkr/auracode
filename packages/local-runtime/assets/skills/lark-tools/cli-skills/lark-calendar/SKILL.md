---
name: lark-calendar
version: 1.0.0
description: "Lark 캘린더(calendar): 캘린더와 일정(회의)을 전반적으로 관리하는 기능을 제공한다. 핵심 시나리오: 일정 조회/검색, 일정 생성/수정, 참석자 관리, 바쁨/한가함 상태 조회와 빈 시간대 추천, 회의실 조회/검색과 예약. 주의: [일정/회의 예약] 또는 [회의실 조회/예약]이 관련되면 반드시 references/lark-calendar-schedule-meeting.md 워크플로를 먼저 읽어야 한다! 자주 쓰는 작업은 Shortcuts를 우선 사용한다: +agenda(오늘/가까운 일정 빠른 개요), +create(일정 생성 및 필요 시 참석자 초대와 회의실 예약), +freebusy(사용자 기본 캘린더의 바쁨/한가함 정보와 rsvp 상태 조회), +rsvp(일정 초대에 응답)"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli calendar --help"
---

# calendar (v4)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**
**CRITICAL — 모든 Shortcuts는 실행하기 전에 반드시 Read 도구로 해당 설명 문서를 먼저 읽으세요. 곧바로 무턱대고 명령을 호출하지 마세요.**
**CRITICAL — [일정/회의 예약] 또는 [회의실 조회/검색]이 관련되면 첫 단계에서 MUST Read 도구로 [`references/lark-calendar-schedule-meeting.md`](references/lark-calendar-schedule-meeting.md)를 읽으세요. 이 단계를 건너뛰고 API나 Shortcut을 직접 호출하지 마세요!**
**CRITICAL — 용어 제약: 사용자가 일상에서 흔히 말하는 "캘린더 하나 잡아 줘", "오늘 캘린더 확인해 줘" 등은 실제로는 대개 일정(Event)을 만들거나 조회하려는 의도이며, 캘린더(Calendar) 컨테이너 자체를 다루려는 것이 아닙니다. 구어의 "캘린더" 의도는 자동으로 "일정" 작업(예: `+create`, `+agenda`)에 매핑하세요.**
**CRITICAL — 회의와 일정의 의도 라우팅:**
- **과거 시점의 회의 조회**: 사용자가 과거 시점의 회의를 명확히 조회하는 경우(예: "어제 회의", "지난주 회의"), **[`../lark-vc/SKILL.md`](../lark-vc/SKILL.md)로 회의 기록을 검색하는 것을 우선하세요**. 회의 데이터에는 일정에서 시작한 화상 회의뿐 아니라 즉석 회의도 포함되므로, 일정 데이터만 조회하면 결과가 불완전해집니다.
- **캘린더/일정 또는 미래 시점 회의 조회**: 사용자가 "캘린더", "일정"이라고 명확히 표현하거나 **미래 시점**의 계획과 관련되면 이 스킬(lark-calendar)의 업무 영역이므로 계속 이 스킬로 처리하세요.


**시간과 날짜 추론 규칙:**
정확성을 위해 시간 추론이 필요할 때는 다음 규칙을 엄격히 따르세요:
- **요일의 정의**: 월요일이 한 주의 첫날이고 일요일이 마지막 날입니다. `다음 주 월요일` 같은 상대 날짜를 계산할 때는 반드시 현재의 실제 날짜와 요일을 기준으로 계산해 날짜를 틀리지 마세요.
- **하루의 범위**: 사용자가 `내일`, `오늘`처럼 어느 하루를 막연히 말하면, 시간 범위는 기본적으로 하루 전체를 포함해야 합니다. 저녁 일정을 빠뜨리지 않도록 조회 범위를 **절대** 임의로 줄이지 마세요.
- **과거 시간 제약**: 완전히 지나간 시간은 예약할 수 없습니다. 유일한 예외는 "현재 시각에 걸쳐 있는" 일정, 즉 시작 시간은 과거이지만 종료 시간은 미래인 일정입니다.

## 핵심 시나리오

### 1. 일정/회의 예약, 사용 가능한 회의실 조회/검색
**BLOCKING REQUIREMENT (차단 요구 사항): 사용자의 의도에 "일정/회의 예약" 또는 "사용 가능한 회의실 조회/검색"이 포함되면 즉시 다른 판단을 멈추고, 먼저 Read 도구로 [`references/lark-calendar-schedule-meeting.md`](references/lark-calendar-schedule-meeting.md)를 끝까지 읽으세요! 이 파일을 읽기 전에는 어떤 일정 생성이나 회의실 조회 작업도 절대 실행하지 마세요.**
**CRITICAL: 이후 작업은 반드시 위 문서에 정의된 워크플로(Workflow)를 엄격히 따라 실행하세요. 이 시나리오를 처리할 때는 기본적으로 "똑똑한 비서"처럼 행동하고 "양식 입력기"가 되지 마세요. 채울 수 있는 기본값은 먼저 채우고, 시간이 충돌하거나 결과를 하나로 확정할 수 없거나 시간 표현이 모호할 때만 먼저 되물으세요.**
**CRITICAL: 실행 순서는 반드시 고정합니다: 먼저 기본값을 채우고, 그다음 시간이 명확한지 판단한 뒤, "명확한 시간" 또는 "모호한 시간/시간 정보 없음" 분기로 들어가세요. 단계를 건너뛰지 마세요.**
**CRITICAL: 시간이 명확하고 회의실이 필요하면 먼저 `+room-find`, 그다음 `+freebusy`를 실행하세요. 시간이 모호하거나 시간 정보가 없으면 먼저 `+suggestion`을 실행하고, 회의실이 필요하면 이어서 `+room-find`를 일괄 실행하세요.**
**CRITICAL: 사용자가 "회의실 조회해 줘", "회의실 찾아 줘", "빈 회의실 검색해 줘", "자주 쓰는 회의실 추천해 줘"라고 하면 기본적으로 회의실 사용 가능 여부를 조회하라는 뜻입니다. 회의실 리소스 목록을 조회하라는 뜻이 아니며, 과거 일정을 가져와 통계 분석하는 것은 더욱 엄금합니다. 전체 규칙은 [lark-calendar-schedule-meeting.md](references/lark-calendar-schedule-meeting.md)를 기준으로 합니다.**
**BLOCKING REQUIREMENT: 사용자의 핵심 요청이 "회의실 조회"라도 [명확한 시작/종료 시간이 제공되지 않았다면] `+room-find`를 직접 호출하는 것은 절대 금지입니다! 반드시 먼저 [시간 없음/모호한 시간] 분기로 들어가 `+suggestion`을 호출해 후보 시간 블록을 얻은 뒤, 그 시간 블록을 `+room-find`에 전달하세요.**
**BLOCKING REQUIREMENT: 시간안이나 회의실안을 골라야 하는 상황(모호한 시간, 시간 없음, 회의실 필요 등)이면, `+create`로 일정을 만들기 전에 반드시 사용자에게 후보안을 보여 주고 명확한 확인을 기다리세요. 사용자 대신 임의로 결정하는 것은 절대 금지입니다.**

## 핵심 개념

- **캘린더(Calendar)**: 일정을 담는 컨테이너. 사용자마다 기본 캘린더(primary calendar)가 하나 있으며, 공유 캘린더를 만들거나 구독할 수도 있다.
- **일정(Event)**: 캘린더의 개별 일정. 시작/종료 시간, 장소, 제목, 참석자 등의 속성을 가진다. 단일 일정과 반복 일정을 지원하며, RFC5545 iCalendar 국제 표준을 따른다.
- ***종일 일정(All-day Event)***: 날짜 단위로만 점유하고 구체적인 시작/종료 시각이 없는 일정. 종료 날짜는 일정 기간에 포함된다.
- **일정 인스턴스(Instance)**: 일정의 구체적인 시간 인스턴스로, 본질적으로 일정을 펼친 것이다. 일반 일정과 예외 일정은 Instance 1개에, 반복 일정은 Instance N개에 대응한다. 시간 구간으로 조회할 때는 인스턴스 뷰로 반복 일정을 독립 인스턴스로 펼쳐 반환받아, 타임라인에 정확히 표시하고 관리할 수 있다.
- **반복 규칙(Rrule/Recurrence Rule)**: 반복 일정의 반복 규칙을 정의한다. 예를 들어 `FREQ=DAILY;UNTIL=20230307T155959Z;INTERVAL=14`는 14일마다 한 번 반복을 뜻한다.
- **예외 일정(Exception)**: 반복 일정 중 원래 반복 일정과 내용이 다른 일정.
- **참석자(Attendee)**: 일정의 참여자. 사용자, 그룹, 회의실 리소스, 외부 이메일 주소 등이 될 수 있다. 참석자마다 독립된 RSVP 상태를 가진다.
- **응답 상태(RSVP)**: 일정 초대에 대한 참석자의 응답 상태(수락/거절/미정).
- **바쁨/한가함 시간(FreeBusy)**: 지정한 시간 구간의 사용자 바쁨/한가함 상태 조회. 회의 시간 조율에 쓴다.
- **회의실(Room)**: "room"은 "방"이 아니라 "회의실"입니다. 의도를 이해하고 처리할 때 "room"과 "방"은 "회의실" 및 관련 작업에 정확히 매핑하세요.
- **시간 블록(Time Slot / Time Block)**: **구체적이고 확정된** 연속 시간 구간(예: `14:00~15:00`). 문서에서는 "오늘 오후", "다음 주"처럼 막연한 "시간 범위/구간"과 엄격히 구별한다. 예약이나 사용 가능한 회의실 조회처럼 확정적인 작업을 호출할 때는 모호한 "시간 범위"가 아니라 확정된 "시간 블록"을 기준으로 해야 한다.

## 리소스 관계

```
Calendar (캘린더)
└── Event (일정)
    ├── Attendee (참석자)
    └── Reminder (알림)
```

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 상위 수준으로 감싼 것이다(`lark-cli calendar +<verb> [flags]`). Shortcut이 있는 작업은 Shortcut을 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+agenda`](references/lark-calendar-agenda.md) | 일정 확인(기본값 오늘) |
| [`+create`](references/lark-calendar-create.md) | 일정 생성 및 참석자 초대(ISO 8601 시간) |
| [`+freebusy`](references/lark-calendar-freebusy.md) | 사용자 기본 캘린더의 바쁨/한가함 정보와 rsvp 상태 조회 |
| [`+room-find`](references/lark-calendar-room-find.md) | 하나 이상의 **명확한** 시간 블록에서 사용 가능한 회의실 검색(**명확한 시간이 없으면 직접 호출 금지, 먼저 +suggestion 필요**) |
| [`+rsvp`](references/lark-calendar-rsvp.md) | 일정에 응답(수락/거절/미정) |
| [`+suggestion`](references/lark-calendar-suggestion.md) | 불명확한 시간이나 일정 기간을 바탕으로 사용 가능한 시간 블록안을 여러 개 추천 |

## 회의실 관련 규칙

- **회의실은 일정 참석자의 한 종류(resource attendee)이며, 일정 없이 단독으로 존재하거나 단독으로 예약할 수 없습니다.**
- **사용자의 의도가 "사용 가능한 회의실 예약/조회/검색"이면 모두 `references/lark-calendar-schedule-meeting.md` 워크플로로 처리해야 합니다.**
- `+room-find`의 시간 입력은 반드시 **확정된 시간 블록**이어야 하며, 시간 구간 검색은 할 수 없습니다.
- **강제 제약: 사용자가 "회의실 조회"만 요청하고 명확한 시간을 주지 않았다면, 반드시 먼저 `+suggestion`을 호출해 사용 가능한 시간 블록을 얻은 뒤 그 시간 블록을 `+room-find`에 넘겨 일괄 조회하세요. 시간을 추측해 무턱대고 `+room-find`를 호출하는 것은 엄금합니다.**

## API Resources

```bash
lark-cli schema calendar.<resource>.<method>   # API 호출 전에 반드시 파라미터 구조를 먼저 확인
lark-cli calendar <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### calendars

  - `create` — 공유 캘린더 생성
  - `delete` — 공유 캘린더 삭제
  - `get` — 캘린더 정보 조회
  - `list` — 캘린더 목록 조회
  - `patch` — 캘린더 정보 수정
  - `primary` — 사용자 기본 캘린더 조회
  - `search` — 캘린더 검색

### event.attendees

  - `batch_delete` — 일정 참석자 삭제
  - `create` — 일정 참석자 추가
  - `list` — 일정 참석자 목록 조회

### events

  - `create` — 일정 생성
  - `delete` — 일정 삭제
  - `get` — 일정 조회
  - `instance_view` — 일정 뷰 조회
  - `patch` — 일정 수정
  - `search` — 일정 검색

### freebusys

  - `list` — 기본 캘린더의 일정 바쁨/한가함 정보 조회

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `calendars.create` | `calendar:calendar:create` |
| `calendars.delete` | `calendar:calendar:delete` |
| `calendars.get` | `calendar:calendar:read` |
| `calendars.list` | `calendar:calendar:read` |
| `calendars.patch` | `calendar:calendar:update` |
| `calendars.primary` | `calendar:calendar:read` |
| `calendars.search` | `calendar:calendar:read` |
| `event.attendees.batch_delete` | `calendar:calendar.event:update` |
| `event.attendees.create` | `calendar:calendar.event:update` |
| `event.attendees.list` | `calendar:calendar.event:read` |
| `events.create` | `calendar:calendar.event:create` |
| `events.delete` | `calendar:calendar.event:delete` |
| `events.get` | `calendar:calendar.event:read` |
| `events.instance_view` | `calendar:calendar.event:read` |
| `events.patch` | `calendar:calendar.event:update` |
| `events.search` | `calendar:calendar.event:read` |
| `freebusys.list` | `calendar:calendar.free_busy:read` |

**주의(필수):**
- 날짜(시간) 문자열과 타임스탬프를 서로 변환할 때는 반드시 시스템 명령이나 스크립트 코드 같은 외부 도구로 처리해 변환의 정확성을 확보하세요. 어기면 심각한 논리 오류가 발생합니다!
