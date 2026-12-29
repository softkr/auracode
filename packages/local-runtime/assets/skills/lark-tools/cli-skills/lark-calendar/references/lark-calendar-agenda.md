
# calendar +agenda

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

View upcoming events. This is a read-only operation and does not modify any event.

Required scopes: ["calendar:calendar.event:read"]

## Commands

```bash
# View today's events (default)
lark-cli calendar +agenda

# Custom time range (ISO 8601)
lark-cli calendar +agenda --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"

# Custom time range (date only)
lark-cli calendar +agenda --start 2026-03-10 --end 2026-03-17

# Human-readable output
lark-cli calendar +agenda --format pretty

# Specify a calendar
lark-cli calendar +agenda --calendar-id cal_xxx
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--start <time>` | No | Start time (ISO 8601 or date only; default: today) |
| `--end <time>` | No | End time (default: same day as `--start`, automatically using the end of that day) |
| `--calendar-id <id>` | No | Calendar ID (the primary calendar is used if omitted) |
| `--format` | No | Output format: json (default) \| pretty |
| `--dry-run` | No | Preview the API call without executing |

## Time formats

`--start` and `--end` support the following formats:

| Format | Example | Description |
|------|------|------|
| ISO 8601 | `2026-03-10T14:00:00+08:00` | Full format |
| Date+time | `2026-03-10 14:00:00` | Time zone filled in automatically |
| Date only | `2026-03-10` | start is 00:00:00, end is 23:59:59 |
| Unix timestamp | `1741564800` | Timestamp in seconds |

## Output format

**Organize the results into an easy-to-read agenda:**

```
## 2026-03-10 Monday

09:00 - 09:30  Stand-up meeting
10:00 - 11:00  Product review
14:00 - 15:00  1:1 with Alice

## 2026-03-11 Tuesday

(No events)
```

**Note: group by date, and you must output in ascending order of start time (a timeline from earliest to latest).** Show the title and duration

## Tips

- Canceled events are filtered out automatically and need no separate handling.
- If there are no events, tell the user "Your schedule is clear".
- Time ranges longer than 40 days are automatically split into multiple queries and the results merged.
- Viewing multiple calendars: first get the calendar list with `lark-cli calendar calendars list --page-all`, then query them one by one.

## See also

- [lark-calendar](../SKILL.md) -- all calendar commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
