
# calendar +freebusy

> **Prerequisite:** read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) first.

Query free/busy information on the user's primary calendar, returning the list of busy periods and rsvp status within the given time range.

Required scopes: ["calendar:calendar.free_busy:read"]

## Commands

```bash
# Query the current user's free/busy for today (default)
lark-cli calendar +freebusy

# Custom time range (date only)
lark-cli calendar +freebusy --start 2026-03-11 --end 2026-03-12

# Custom time range (full ISO 8601)
lark-cli calendar +freebusy --start "2026-03-11T08:00:00+08:00" --end "2026-03-11T18:00:00+08:00"

# Query free/busy information of a specified user
lark-cli calendar +freebusy --start 2026-03-11 --end 2026-03-12 --user-id ou_xxx

# Human-readable output
lark-cli calendar +freebusy --format pretty
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--start <time>` | No | Query start time (ISO 8601 or date only; default: today) |
| `--end <time>` | No | Query end time (default: same day as `--start`, automatically using the end of that day) |
| `--user-id <open_id>` | No | ID of the user to query (`ou_` prefix). If omitted, the currently logged-in user is queried; it must be specified explicitly when calling with bot identity |
| `--format` | No | Output format: json (default) \| pretty |
| `--dry-run` | No | Preview the API call without executing |

## Time formats

`--start` and `--end` support the following formats:

| Format | Example | Description |
|------|------|------|
| ISO 8601 | `2026-03-11T09:00:00+08:00` | Full format |
| Date+time | `2026-03-11 09:00:00` | Time zone filled in automatically |
| Date only | `2026-03-11` | start is 00:00:00, end is 23:59:59 |
| Unix timestamp | `1741564800` | Timestamp in seconds |

## Output examples

### Table format

```
start             end               rsvp_status
----------------  ----------------  -----------
2026-03-11 10:00  2026-03-11 10:30  Accept
2026-03-11 14:00  2026-03-11 15:00  Tentative

2 busy periods in total
```

### JSON format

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

## Typical scenarios

### 1. Finding free time slots for an event or meeting

```bash
# Query today's busy periods
lark-cli calendar +freebusy

# Query working hours
lark-cli calendar +freebusy \
  --start "2026-03-11T08:00:00+08:00" \
  --end "2026-03-11T18:00:00+08:00"
```

### 2. Checking team member availability

```bash
# Query multiple members to find common free time
lark-cli calendar +freebusy --start 2026-03-12 --user-id ou_member_a
lark-cli calendar +freebusy --start 2026-03-12 --user-id ou_member_b
```

## Notes

1. **Primary calendar only** — this command returns only free/busy information from the user's primary calendar; other subscribed calendars are not included
2. **Privacy protection** — only the start and end times of busy periods are returned, not details such as event titles or descriptions
3. **bot identity** — a bot must specify the user to query with `--user-id`

## Comparison with other commands

| Command | Purpose | Output |
|------|------|----------|
| `calendar +freebusy` | Query free/busy periods | Returns only the list of busy periods (no event details) |
| `calendar +agenda` | View the agenda | Returns the full list of events (including titles, descriptions, etc.) |

**Which to choose**:
- **When you only need to know whether someone is free** → use `+freebusy` (faster, protects privacy)
- **When you need to see event details** → use `+agenda`

## See also

- [lark-calendar-agenda](lark-calendar-agenda.md) — view the agenda
- [lark-calendar-create](lark-calendar-create.md) — create an event
- [lark-calendar-suggestion](lark-calendar-suggestion.md) — suggest multiple available time block options from an indefinite time or a time period
- [lark-calendar](../SKILL.md) — complete calendar API
