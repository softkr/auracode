---
name: lark-workflow-standup-report
version: 1.0.0
description: "일정 및 할 일 요약: calendar +agenda와 task +get-my-tasks를 편성해 지정한 날짜의 일정과 미완료 작업 요약을 생성한다. 오늘/내일/이번 주 일정을 파악할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
---

# 일정 및 할 일 요약 워크플로

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 적용 시나리오

- "오늘 일정 뭐 있어" / "오늘 일정이랑 할 일"
- "내일 무슨 회의 있어" / "내일 일정과 미완료 작업"
- "오늘 뭘 해야 하는지 알려 줘" / "아침 브리핑"
- "업무 시작 요약" / "standup report"
- "이번 주에 남은 일정 뭐 있어"

## 전제 조건

**user 신원**만 지원합니다. 실행 전에 승인이 되어 있는지 확인하세요:

```bash
lark-cli auth login --recommend          # 권장 scope 전체를 한 번에 확보(calendar / task 등 자주 쓰는 domain 포함)
```

## 워크플로

```
{date} ─┬─► calendar +agenda [--start/--end] ──► 일정 목록(회의/이벤트)
        └─► task +get-my-tasks [--due-end]    ──► 미완료 할 일 목록
                    │
                    ▼
              AI 요약(시간 변환 + 충돌 감지 + 정렬)──► 요약
```

### Step 1: 일정 가져오기

```bash
# 오늘(기본값, 추가 파라미터 불필요)
lark-cli calendar +agenda

# 날짜 범위 지정(반드시 ISO 8601 형식 사용, "tomorrow" 같은 자연어는 지원하지 않음)
lark-cli calendar +agenda --start "2026-03-26T00:00:00+08:00" --end "2026-03-26T23:59:59+08:00"
```

> **주의**: `--start` / `--end`는 ISO 8601 형식(예: `2026-01-01` 또는 `2026-01-01T15:04:05+08:00`)과 Unix timestamp만 지원하며, `"tomorrow"`, `"next monday"` 같은 자연어는 **지원하지 않습니다**. AI가 현재 날짜를 기준으로 목표 날짜를 직접 계산해야 합니다.

출력 포함 항목: event\_id, summary, start\_time(timestamp + timezone 포함), end\_time, free\_busy\_status, self\_rsvp\_status.

### Step 2: 미완료 할 일 가져오기

```bash
# 기본값: 현재 사용자에게 배정된 미완료 작업 반환(최대 20건)
lark-cli task +get-my-tasks

# 지정 날짜 전에 마감되는 것만 조회(요약 상황에 권장, 데이터 양 감소)
lark-cli task +get-my-tasks --due-end "2026-03-27T23:59:59+08:00"

# 전체 가져오기(20건을 넘을 때)
lark-cli task +get-my-tasks --page-all
```

> **주의**: 필터 조건이 없으면 과거 할 일이 대량으로 반환될 수 있어(실측 30건 이상, 100KB+) 컨텍스트 한도를 넘기 쉽습니다. 요약 상황에서의 권장 사항:
> - `--due-end`로 목표 날짜 전에 마감되는 작업만 필터링
> - 마감일 없는 작업도 필요하면 필터 없이 가져오되, AI 요약에서는 **최근 30일 안에 생성된 것**만 보여 주고 나머지는 "그 밖의 과거 할 일 N건"으로 접기

### Step 3: AI 요약

Step 1과 Step 2의 결과를 합쳐 다음 구조로 출력하세요:

```
## {날짜} 요약({YYYY-MM-DD X요일})

### 일정
| 시간 | 이벤트 | 주최자 | 상태 |
|------|------|--------|------|
| 09:00-10:00 | 제품 요구사항 검토 | 김민수 | 수락됨 |
| 14:00-15:00 | 기술 방안 논의 | 이영희 | 확인 대기 |

### 할 일
- [ ] {task_summary}(마감: {due_date})
- [ ] {task_summary}

### 정리
- 총 {n}건의 회의, {m}건의 할 일
- 충돌 알림: {시간이 겹치는 일정 나열}
- 비어 있는 시간대: {free_slots}(일정에서 계산)
```

**데이터 처리 규칙:**

1. **시간 변환**: API는 Unix timestamp를 반환하므로 `timezone` 필드(보통 `Asia/Shanghai`)에 따라 `HH:mm` 형식으로 변환
2. **RSVP 상태 매핑**:
   | API 값 | 표시 문구 |
   |--------|---------|
   | `accept` | 수락됨 |
   | `decline` | 거부됨 |
   | `needs_action` | 확인 대기 |
   | `tentative` | 미정 |
3. **일정 정렬**: 시작 시각 오름차순
4. **충돌 감지**: 시간순으로 정렬한 뒤 인접한 일정의 시간이 겹치는지(앞 일정 end\_time > 뒤 일정 start\_time) 확인하고, 겹치면 정리에 충돌 묶음을 나열
5. **거부한 일정**: "거부됨"으로 표시하되 바쁜 시간대와 충돌 감지에는 포함하지 않음
6. **할 일 정렬**: 마감 시각 오름차순, 기한이 지난 것은 "기한 지남"으로 표시하고 마감 시각이 없는 것은 마지막에 배치

## 권한 표

| 명령 | 필요한 scope |
|------|-----------|
| `calendar +agenda` | `calendar:calendar.event:read` |
| `task +get-my-tasks` | `task:task:read` |

## 참고

- [lark-shared](../lark-shared/SKILL.md) — 인증, 권한(필독)
- [lark-calendar](../lark-calendar/SKILL.md) — `+agenda` 상세 사용법
- [lark-task](../lark-task/SKILL.md) — `+get-my-tasks` 상세 사용법
