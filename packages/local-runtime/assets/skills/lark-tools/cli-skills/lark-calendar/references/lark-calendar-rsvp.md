# calendar +rsvp

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

지정한 일정에 응답해 현재 사용자의 RSVP 상태(수락, 거절, 미정)를 업데이트한다.

필요한 scopes: ["calendar:calendar.event:reply"]

## 명령

```bash
# 일정에 수락으로 응답(기본 캘린더 사용)
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status accept

# 일정에 거절로 응답
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status decline

# 일정에 미정으로 응답
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status tentative

# 다른 캘린더의 일정 지정
lark-cli calendar +rsvp --calendar-id cal_xxx --event-id evt_xxx --rsvp-status accept
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--event-id <id>` | **예** | 일정 ID |
| `--rsvp-status <status>` | **예** | 응답 상태. 선택 값: `accept` (수락), `decline` (거절), `tentative` (미정) |
| `--calendar-id <id>` | 아니요 | 캘린더 ID(생략하면 기본 캘린더 사용) |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 안내

- 초대받은 일정에만 응답할 수 있다.
- 호출 전에 보통 `+agenda` 같은 명령으로 구체적인 `event-id`를 얻어야 한다.

## 참고

- [lark-calendar](../SKILL.md) -- 캘린더 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
