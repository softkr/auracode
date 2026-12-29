# calendar +suggestion

> **Prerequisite:** read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) first.

Recommend multiple available time block options from an indefinite time or a time period. Helps the user solve the problem of coordinating times.

**When to call (Agent Guidance):**
- ✅ **When the user's request involves finding time blocks and the time is not fully decided** (e.g. `today`, `within 3 days`, `this week`, `afternoon`, `no time mentioned`), call this tool to get recommended time blocks for the user to choose from (not limited to booking events).
- ❌ **When the user has already specified an exact point in time** (e.g. `3 PM today`), there is **no need** to call this tool

Required scopes: ["calendar:calendar.free_busy:read"]

## Commands

```bash
# Get the default time suggestions (search range: from the current time to the end of the day)
lark-cli calendar +suggestion

# Get suggestions within a specified time range (date shorthand or full ISO 8601 supported)
lark-cli calendar +suggestion \
  --start "2026-03-19" \
  --end "2026-03-20"

# Get suggestions taking attendees and meeting duration into account (duration unit: minutes)
# --attendee-ids accepts a mixed list of users (ou_ prefix) and groups (oc_ prefix)
lark-cli calendar +suggestion \
  --start "2026-03-19T14:00:00+08:00" \
  --end "2026-03-19T18:00:00+08:00" \
  --attendee-ids ou_xxx,oc_yyy \
  --duration-minutes 60

# Exclude specific time periods
lark-cli calendar +suggestion \
  --start "2026-03-19T08:00:00+08:00" \
  --end "2026-03-19T18:00:00+08:00" \
  --exclude "2026-03-19T12:00:00+08:00~2026-03-19T13:00:00+08:00"

# JSON output
lark-cli calendar +suggestion \
  --start "2026-03-19T08:00:00+08:00" \
  --end "2026-03-19T18:00:00+08:00" \
  --format json
```

## Parameters

| Parameter                              | Required    | Description                                                                  |
| ------------------------------- | ----- | ------------------------------------------------------------------- |
| `--start <time>`                | No     | Start time of the search range (supports date/ISO 8601 etc.; default: **current time**)                                |
| `--end <time>`                  | No     | End time of the search range (default: same day as `--start`, automatically using the end of that day)                                                     |
| `--attendee-ids <id_list>`     | No     | List of target attendee IDs. Extract the IDs of the corresponding entities. Supports users (`ou_` prefix) and groups (`oc_` prefix). Separate multiple IDs with half-width (ASCII) commas |
| `--event-rrule <rrule>`         | No     | Recurrence rule of a recurring event. See rfc5545 for how to set it. **[⚠️Note: the system does not support COUNT at all. To limit the number of repetitions, you must convert it to UNTIL]**. Example value: "FREQ=DAILY;INTERVAL=1"                                              |
| `--duration-minutes <min>`      | No     | Meeting duration (minutes). Use the value the user explicitly specified first; if none, try to infer it from context; if inference fails, do not pass it                                        |
| `--timezone <tz>`               | No     | Time zone of the event being booked, as explicitly mentioned in the conversation (default: the user's device time zone, e.g. `Asia/Shanghai`)                                |
| `--exclude <times>`             | No     | Time blocks to exclude. Supports the `start~end` format (e.g. `2026-03-19T12:00:00+08:00~2026-03-19T13:00:00+08:00`); separate multiple blocks with commas |
| `--format <flag>`               | No     | Output format (fixed to `json`) |
| `--dry-run`                     | No     | Preview the API call without executing it                                                       |

## Time formats

`--start`, `--end`, and `--exclude` automatically parse the following formats:

| Format            | Example                          | Description                   |
| ------------- | --------------------------- | -------------------- |
| ISO 8601      | `2026-03-19T08:40:29+08:00` | Full format, precisely including date, time, and a time zone offset with a colon |
| Date+time       | `2026-03-19 08:40:29`       | Time zone filled in automatically               |
| Date only          | `2026-03-19`                | start is 00:00:00, end is 23:59:59 |
| Unix timestamp     | `1741564800`                | Timestamp in seconds               |

## Output format

**Organize the suggestions into an easy-to-read list of options, with polished reasons for each recommendation:**

```text
## 2026-03-19 Thursday

- **Option 1: 10:00 - 10:30**
  Reason: all attendees are free.

```
> **AI behavior guidelines:** 
> - **Show options and reasons in a structured way**: present the recommended time options as a clear list and ask the user directly for their preference. You **must** combine "the user's original request" with the "recommendation reason" to explain the advantages of each time block; the wording must be concise, direct, and unambiguous.
> - **Report conflicts truthfully**: the returned suggestions are not all necessarily completely free (even when explicitly asked to find free time, the system also returns options with free/busy conflicts if the conditions are hard to meet). Whether a suggestion is completely free can be judged by whether its reason states "completely free" or "no free/busy conflicts at all". If a suggestion has a free/busy conflict, you **must** truthfully explain the conflict to the user when showing the option, and must never mislead the user into thinking it is completely free.
> - **Offer improvement suggestions proactively**: when either of the following conditions is met (1. the returned result has content in the `ai_action_guidance` field; 2. the user asked to find a free time but none of the suggestions is completely free), you **must** proactively offer improvement suggestions. If the `ai_action_guidance` field exists, generate the guiding wording strictly according to its core intent; otherwise, proactively offer reasonable alternatives based on the actual conflicts (e.g. suggest adjusting the time range, meeting duration, or attendees).

## Typical scenarios

### 1. Finding a meeting time when several people are all free

```bash
# Specify two attendees and ask for a free 45-minute slot
lark-cli calendar +suggestion \
  --start "2026-03-19T08:00:00+08:00" \
  --end "2026-03-19T18:00:00+08:00" \
  --attendee-ids ou_member_a,ou_member_b \
  --duration-minutes 45
```

### 2. The user is not satisfied with the current suggestions and asks for "different ones"

```bash
# Pass the previously suggested time slots as exclusions
lark-cli calendar +suggestion \
  --start "2026-03-19T08:00:00+08:00" \
  --end "2026-03-19T18:00:00+08:00" \
  --exclude "2026-03-19T10:00:00+08:00~2026-03-19T10:30:00+08:00"
```

## Comparison with other commands

| Command                     | Purpose       | Output                |
| ---------------------- | -------- | ------------------- |
| `calendar +suggestion` | Recommend multiple available time block options from an indefinite time or a time period | Returns several recommended time slots with their reasons, plus follow-up suggestions |
| `calendar +freebusy`   | Query free/busy periods   | Returns only the list of busy periods and rsvp status (no event details)    |

**Which to choose**:

- **Finding available time (including for meetings, etc.)** → prefer `+suggestion` to get smart suggestions directly
- **Finding out an individual's current busy status** → use `+freebusy`

## See also

- [lark-calendar-create](lark-calendar-create.md) — create an event
- [lark-calendar-freebusy](lark-calendar-freebusy.md) — query free/busy periods and rsvp status
- [lark-calendar](../SKILL.md) — complete calendar API