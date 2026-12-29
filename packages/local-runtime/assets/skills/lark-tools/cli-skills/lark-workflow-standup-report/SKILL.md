---
name: lark-workflow-standup-report
version: 1.0.0
description: "Schedule and task summary: orchestrates calendar +agenda and task +get-my-tasks to generate a summary of the events and incomplete tasks for a specified date. Use to get an overview of the schedule for today/tomorrow/this week."
metadata:
  requires:
    bins: ["lark-cli"]
---

# Schedule and task summary workflow

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Applicable scenarios

- "What is on my schedule today" / "My schedule and tasks for today"
- "What meetings do I have tomorrow" / "Schedule and incomplete tasks for tomorrow"
- "Tell me what I need to do today" / "morning briefing"
- "Start-of-work summary" / "standup report"
- "What events are left this week"

## Prerequisites

**user identity** is the only one supported. Before running, make sure authorization is in place:

```bash
lark-cli auth login --recommend          # Obtain the full recommended scope set at once (includes common domains such as calendar / task)
```

## Workflow

```
{date} ─┬─► calendar +agenda [--start/--end] ──► event list (meetings/events)
        └─► task +get-my-tasks [--due-end]    ──► incomplete task list
                    │
                    ▼
              AI summary (time conversion + conflict detection + sorting)──► summary
```

### Step 1: Get events

```bash
# Today (default, no extra parameters needed)
lark-cli calendar +agenda

# Specify a date range (ISO 8601 format required; natural language such as "tomorrow" is not supported)
lark-cli calendar +agenda --start "2026-03-26T00:00:00+08:00" --end "2026-03-26T23:59:59+08:00"
```

> **Note**: `--start` / `--end` support only ISO 8601 format (e.g. `2026-01-01` or `2026-01-01T15:04:05+08:00`) and Unix timestamp, and **do not support** natural language such as `"tomorrow"` or `"next monday"`. The AI must compute the target date itself from the current date.

Output includes: event\_id, summary, start\_time (with timestamp + timezone), end\_time, free\_busy\_status, self\_rsvp\_status.

### Step 2: Get incomplete tasks

```bash
# Default: returns incomplete tasks assigned to the current user (at most 20)
lark-cli task +get-my-tasks

# Query only those due before the specified date (recommended for summaries, reduces data volume)
lark-cli task +get-my-tasks --due-end "2026-03-27T23:59:59+08:00"

# Fetch all (when more than 20)
lark-cli task +get-my-tasks --page-all
```

> **Note**: without filter conditions, a large number of past tasks may be returned (measured 30+ items, 100KB+), which easily exceeds the context limit. Recommendations for summaries:
> - Filter with `--due-end` to only the tasks due before the target date
> - If tasks without a due date are also needed, fetch without the filter, but in the AI summary show only those **created within the last 30 days** and collapse the rest into "N other past tasks"

### Step 3: AI summary

Combine the results of Step 1 and Step 2 and output them in the following structure:

```
## {date} summary ({YYYY-MM-DD weekday})

### Schedule
| Time | Event | Organizer | Status |
|------|------|--------|------|
| 09:00-10:00 | Product requirements review | Alice | Accepted |
| 14:00-15:00 | Technical approach discussion | Bob | Pending |

### Tasks
- [ ] {task_summary} (due: {due_date})
- [ ] {task_summary}

### Wrap-up
- {n} meetings and {m} tasks in total
- Conflict alerts: {list events with overlapping times}
- Free time slots: {free_slots} (computed from the schedule)
```

**Data processing rules:**

1. **Time conversion**: the API returns Unix timestamps, so convert them to `HH:mm` format according to the `timezone` field (usually `Asia/Shanghai`)
2. **RSVP status mapping**:
   | API value | Display text |
   |--------|---------|
   | `accept` | Accepted |
   | `decline` | Declined |
   | `needs_action` | Pending |
   | `tentative` | Tentative |
3. **Event sorting**: ascending by start time
4. **Conflict detection**: after sorting by time, check whether adjacent events overlap (end\_time of the earlier event > start\_time of the later event), and if so list the conflict group in the wrap-up
5. **Declined events**: mark as "Declined" but exclude them from busy time slots and conflict detection
6. **Task sorting**: ascending by due time; mark overdue ones as "Overdue" and place those without a due time last

## Permission table

| Command | Required scope |
|------|-----------|
| `calendar +agenda` | `calendar:calendar.event:read` |
| `task +get-my-tasks` | `task:task:read` |

## See also

- [lark-shared](../lark-shared/SKILL.md) — authentication, permissions (required reading)
- [lark-calendar](../lark-calendar/SKILL.md) — detailed usage of `+agenda`
- [lark-task](../lark-task/SKILL.md) — detailed usage of `+get-my-tasks`
