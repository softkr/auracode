
# calendar +freebusy

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽으세요.

사용자 기본 캘린더의 바쁨/한가함 정보를 조회해, 지정한 시간 범위의 바쁜 시간대 목록과 rsvp 상태를 반환한다.

필요한 scopes: ["calendar:calendar.free_busy:read"]

## 명령

```bash
# 현재 사용자의 오늘 바쁨/한가함 조회(기본값)
lark-cli calendar +freebusy

# 사용자 지정 시간 범위(날짜만)
lark-cli calendar +freebusy --start 2026-03-11 --end 2026-03-12

# 사용자 지정 시간 범위(전체 ISO 8601)
lark-cli calendar +freebusy --start "2026-03-11T08:00:00+08:00" --end "2026-03-11T18:00:00+08:00"

# 지정한 사용자의 바쁨/한가함 정보 조회
lark-cli calendar +freebusy --start 2026-03-11 --end 2026-03-12 --user-id ou_xxx

# 사람이 읽기 쉬운 형식으로 출력
lark-cli calendar +freebusy --format pretty
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--start <time>` | 아니요 | 조회 시작 시간(ISO 8601 또는 날짜만, 기본값 당일) |
| `--end <time>` | 아니요 | 조회 종료 시간(기본값은 `--start`와 같은 날이며, 당일 종료 시간을 자동 적용) |
| `--user-id <open_id>` | 아니요 | 조회 대상 사용자 ID(`ou_` 접두사). 생략하면 현재 로그인한 사용자를 조회하며, bot 신원으로 호출할 때는 반드시 명시한다 |
| `--format` | 아니요 | 출력 형식: json(기본값) \| pretty |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 시간 형식

`--start`와 `--end`는 다음 형식을 지원한다:

| 형식 | 예시 | 설명 |
|------|------|------|
| ISO 8601 | `2026-03-11T09:00:00+08:00` | 전체 형식 |
| 날짜+시간 | `2026-03-11 09:00:00` | 시간대 자동 보완 |
| 날짜만 | `2026-03-11` | start는 00:00:00, end는 23:59:59 |
| Unix 타임스탬프 | `1741564800` | 초 단위 타임스탬프 |

## 출력 예시

### 표 형식

```
start             end               rsvp_status
----------------  ----------------  -----------
2026-03-11 10:00  2026-03-11 10:30  수락
2026-03-11 14:00  2026-03-11 15:00  미정

바쁜 시간대 총 2개
```

### JSON 형식

```json
[
  {
    "start_time": "2026-03-11T10:00:00+08:00",
    "end_time": "2026-03-11T10:30:00+08:00",
    "rsvp_status": "accept"
  },
  {
    "start_time": "2026-03-11T14:00:00+08:00",
    "end_time": "2026-03-11T15:00:00+08:00",
    "rsvp_status": "tentative"
  }
]
```

## 대표 시나리오

### 1. 일정 회의를 위한 빈 시간대 찾기

```bash
# 오늘의 바쁜 시간대 조회
lark-cli calendar +freebusy

# 근무 시간대 조회
lark-cli calendar +freebusy \
  --start "2026-03-11T08:00:00+08:00" \
  --end "2026-03-11T18:00:00+08:00"
```

### 2. 팀원의 가용성 확인

```bash
# 여러 구성원을 조회해 공통 빈 시간 찾기
lark-cli calendar +freebusy --start 2026-03-12 --user-id ou_member_a
lark-cli calendar +freebusy --start 2026-03-12 --user-id ou_member_b
```

## 유의 사항

1. **기본 캘린더만 조회** — 이 명령은 사용자 기본 캘린더의 바쁨/한가함 정보만 반환하며, 다른 구독 캘린더는 포함하지 않는다
2. **개인정보 보호** — 바쁜 시간대의 시작/종료 시간만 반환하며, 일정 제목이나 설명 같은 상세 정보는 포함하지 않는다
3. **bot 신원** — bot은 반드시 `--user-id`로 조회할 사용자를 지정해야 한다

## 다른 명령과 비교

| 명령 | 용도 | 출력 내용 |
|------|------|----------|
| `calendar +freebusy` | 바쁨/한가함 시간대 조회 | 바쁜 시간대 목록만 반환(일정 상세 없음) |
| `calendar +agenda` | 일정 확인 | 전체 일정 목록 반환(제목, 설명 등 포함) |

**선택 권장**:
- **비어 있는지만 알면 될 때** → `+freebusy` 사용(더 빠르고 개인정보 보호)
- **일정 상세를 봐야 할 때** → `+agenda` 사용

## 참고

- [lark-calendar-agenda](lark-calendar-agenda.md) — 일정 확인
- [lark-calendar-create](lark-calendar-create.md) — 일정 생성
- [lark-calendar-suggestion](lark-calendar-suggestion.md) — 불명확한 시간이나 일정 기간을 바탕으로 사용 가능한 시간 블록안을 여러 개 추천
- [lark-calendar](../SKILL.md) — 캘린더 전체 API
