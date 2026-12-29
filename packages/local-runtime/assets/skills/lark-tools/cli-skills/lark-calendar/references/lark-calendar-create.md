
# calendar +create

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Create an event and invite attendees as needed.

Required scopes: ["calendar:calendar.event:create","calendar:calendar.event:update"]

## Recommended command

```bash
# Create an event + invite attendees (ISO 8601 time)
lark-cli calendar +create \
  --summary "Product review" \
  --start "2026-03-12T14:00+08:00" \
  --end "2026-03-12T15:00+08:00" \
  --attendee-ids ou_aaa,ou_bbb

# No attendees
lark-cli calendar +create \
  --summary "Lunch" \
  --start "2026-03-12T12:00+08:00" \
  --end "2026-03-12T13:00+08:00"

# Specify a calendar
lark-cli calendar +create --summary "..." --start "..." --end "..." \
  --calendar-id cal_xxx
```

Parameters:

| Parameter | Required | Description |
|------|------|------|
| `--summary <text>` | No | Event title. Note: do not put time, location, or people information in the title |
| `--start <time>` | Yes | Start time (ISO 8601, e.g. `2026-03-12T14:00+08:00`) |
| `--end <time>` | Yes | End time (ISO 8601) |
| `--description <text>` | No | Detailed event description. Provides the meeting agenda, activity content, things to note, links, etc. Used together with summary and covers only the current event's information |
| `--attendee-ids <id_list>` | No | List of attendee IDs (comma-separated). Supports users (`ou_`), groups (`oc_`), and meeting rooms (`omm_`). When AI extracts them, the corresponding prefix must be kept |
| `--calendar-id <id>` | No | Calendar ID (the primary calendar is used if omitted) |
| `--rrule <rrule>` | No | Recurrence rule of a recurring event. See rfc5545 for how to set it. **[⚠️Note: the system does not support COUNT at all. To limit the number of repetitions, you must convert it to UNTIL]**. Example value: "FREQ=DAILY;INTERVAL=1" |
| `--dry-run` | No | Preview the API call without executing |

> **⚠️ `rrule` restriction: the Lark calendar system does not support the `COUNT` parameter. When there is a requirement to limit the number of repetitions, you must calculate it yourself from the start time and frequency and convert it to the `UNTIL=<specific date>` format.**
> `attendee_ability: "can_modify_event"` is set automatically, so attendees can see each other and edit the event.
> `free_busy_status: "busy"` is set automatically, so the event's default free/busy status is busy.
> `reminders: [{"minutes": 5}]` is set automatically, so by default a reminder is sent 5 minutes before the event starts.
> `vchat: {"vc_type": "vc"}` is set automatically, so by default the event includes a Lark video meeting. If you need a different video meeting type or no video meeting, use the full API command.
> Failure protection: if adding attendees fails (e.g. a wrong open_id), the CLI automatically deletes the empty event it just created (rollback; attendees are not notified).

## Advanced usage (full API commands)

To set advanced parameters such as `location` (geographic location, excluding meeting room location), `visibility` (event visibility), custom `reminders` (reminder settings), custom `attendee_ability` (attendee permissions), custom `free_busy_status` (event free/busy status), optional attendance for attendees, or all-day events, use the full API commands:
**Note**:
- The start date and end date of an all-day event must be the first day the event starts and the last day it ends, respectively. For a one-day event, the start date and end date are the same.

```bash
# Step 1: create the event (with advanced parameters)
## View the full parameter definitions
lark-cli schema calendar.events.create
## Create an event
lark-cli calendar events create --calendar-id primary --data '{
  "summary": "Product review",
  "description": "Sharing topic for this week: CLI architecture design",
  "start_time": { "timestamp": "1741586400" },
  "end_time": { "timestamp": "1741593600" },
  "location": { "name": "5F-Large meeting room" },
  "attendee_ability": "can_modify_event",
  "reminders": [{ "minutes": 15 }]
}'

# Step 2: add attendees (use the calendar_id and event_id returned by step 1)
## View the full parameter definitions
lark-cli schema calendar.event.attendees.create
## Add attendees
lark-cli calendar event.attendees create \
  --calendar-id <CALENDAR_ID> --event-id <EVENT_ID> \
  --data '{"attendees": [{"type": "user", "user_id": "ou_xxx"}]}'

# Optional step 3 (recommended): if step 2 fails, roll back by deleting the empty event
## View the full parameter definitions
lark-cli schema calendar.events.delete
## Delete the empty event
lark-cli calendar events delete \
  --calendar-id <CALENDAR_ID> --event-id <EVENT_ID> \
  --params '{"need_notification":false}'

```

> The time parameters of the full API commands are **Unix second strings** (not ISO 8601).
> When you run the two steps yourself, keep the third "roll back by deleting on failure" step so no empty event is left behind.

## Attendee types

| `type` | `user_id` format | Description |
|--------|---------------|------|
| `user` | `ou_xxx`(open_id) | Lark user |
| `group` | `oc_xxx` | Lark group |
| `resource` | `omm_xxx` | Meeting room |
| `third_party` | Email address | External attendee |

> [!CAUTION]
> This is a **write operation** -- confirm the user's intent before running it.

## See also

- [lark-calendar](../SKILL.md) -- all calendar commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
- [lark-calendar-suggestion](lark-calendar-suggestion.md) -- suggest multiple available time block options from an indefinite time or a time period
