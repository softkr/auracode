---
name: lark-calendar
version: 1.0.0
description: "Lark Calendar (calendar): provides comprehensive management of calendars and events (meetings). Core scenarios: viewing/searching events, creating/updating events, managing attendees, querying free/busy status and suggesting free time slots, querying/searching and booking meeting rooms. Note: whenever [booking an event/meeting] or [querying/booking a meeting room] is involved, you must first read the references/lark-calendar-schedule-meeting.md workflow! Prefer Shortcuts for frequent operations: +agenda (quick overview of today's/upcoming events), +create (create an event, inviting attendees and booking meeting rooms as needed), +freebusy (query free/busy information and rsvp status on the user's primary calendar), +rsvp (respond to event invitations)"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli calendar --help"
---

# calendar (v4)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**
**CRITICAL — Before running any Shortcut, you must first read its corresponding documentation with the Read tool. Do not call commands blindly.**
**CRITICAL — Whenever [booking an event/meeting] or [querying/searching meeting rooms] is involved, as the first step you MUST use the Read tool to read [`references/lark-calendar-schedule-meeting.md`](references/lark-calendar-schedule-meeting.md). Do not skip this step and call an API or Shortcut directly!**
**CRITICAL — Terminology constraint: when users casually say things like "book me a calendar" or "check today's calendar", their actual intent is usually to create or query an event (Event), not to operate on the calendar (Calendar) container itself. Automatically map a colloquial "calendar" intent to "event" operations (e.g. `+create`, `+agenda`).**
**CRITICAL — Intent routing between meetings and events:**
- **Querying past meetings**: when the user explicitly queries meetings in the past (e.g. "yesterday's meeting", "last week's meetings"), **prefer searching meeting records with [`../lark-vc/SKILL.md`](../lark-vc/SKILL.md)**. Meeting data includes not only video meetings started from events but also instant meetings, so querying only event data gives incomplete results.
- **Querying calendar/events or future meetings**: when the user explicitly says "calendar" or "event", or the request involves plans at a **future time**, it belongs to the domain of this skill (lark-calendar), so keep handling it with this skill.


**Time and date inference rules:**
To ensure accuracy, follow these rules strictly whenever time inference is needed:
- **Definition of weekdays**: Monday is the first day of the week and Sunday is the last. When computing relative dates such as `next Monday`, always calculate from the current actual date and weekday so you do not get the date wrong.
- **Range of a day**: when the user refers to a day in general, such as `tomorrow` or `today`, the time range should cover the whole day by default. **Never** shrink the query range on your own, so that evening plans are not missed.
- **Past time constraint**: time that has completely passed cannot be booked. The only exception is an event that "spans the current time", i.e. its start time is in the past but its end time is in the future.

## Core scenarios

### 1. Booking events/meetings, querying/searching available meeting rooms
**BLOCKING REQUIREMENT: if the user's intent includes "booking an event/meeting" or "querying/searching available meeting rooms", immediately stop all other reasoning and first use the Read tool to read [`references/lark-calendar-schedule-meeting.md`](references/lark-calendar-schedule-meeting.md) to the end! Until you have read this file, never perform any event creation or meeting room query.**
**CRITICAL: Subsequent operations must strictly follow the workflow (Workflow) defined in the document above. When handling this scenario, by default act as a "smart assistant", not a "form filler". Fill in whatever defaults can be filled first, and ask a follow-up question first only when times conflict, the result cannot be uniquely determined, or the time expression is ambiguous.**
**CRITICAL: The execution order is strictly fixed: first fill in defaults, then determine whether the time is definite, then enter either the "definite time" or the "vague time / no time information" branch. Do not skip steps.**
**CRITICAL: When the time is definite and a meeting room is needed, run `+room-find` first, then `+freebusy`. When the time is vague or there is no time information, run `+suggestion` first, and if a meeting room is needed then run `+room-find` in a batch.**
**CRITICAL: When the user says "check meeting rooms", "find a meeting room", "search for free meeting rooms", or "recommend frequently used meeting rooms", by default this means querying meeting room availability. It does not mean querying the meeting room resource list, and fetching past events for statistical analysis is even more strictly forbidden. The complete rules in [lark-calendar-schedule-meeting.md](references/lark-calendar-schedule-meeting.md) are authoritative.**
**BLOCKING REQUIREMENT: Even if the user's core request is "check meeting rooms", as long as [no definite start and end time has been provided], calling `+room-find` directly is absolutely forbidden! You must first enter the [no time / vague time] branch, call `+suggestion` to get candidate time blocks, and then pass those time blocks to `+room-find`.**
**BLOCKING REQUIREMENT: Whenever a time option or meeting room option has to be chosen (vague time, no time, a meeting room needed, etc.), before creating the event with `+create` you must show the candidate options to the user and wait for explicit confirmation. Deciding on the user's behalf is absolutely forbidden.**

## Core concepts

- **Calendar (Calendar)**: the container that holds events. Each user has one primary calendar (primary calendar) and can also create or subscribe to shared calendars.
- **Event (Event)**: a single entry in a calendar, with attributes such as start/end time, location, title, and attendees. Supports single and recurring events and follows the RFC5545 iCalendar international standard.
- ***All-day Event (All-day Event)***: an event that occupies time only by date, with no specific start/end time of day. The end date is included in the event period.
- **Event instance (Instance)**: a specific time instance of an event, essentially the expansion of an event. A normal event and an exception event correspond to 1 Instance; a recurring event corresponds to N Instances. When querying by time range, the instance view returns recurring events expanded into independent instances, so they can be displayed and managed accurately on a timeline.
- **Recurrence rule (Rrule/Recurrence Rule)**: defines how a recurring event repeats. For example, `FREQ=DAILY;UNTIL=20230307T155959Z;INTERVAL=14` means repeating once every 14 days.
- **Exception event (Exception)**: an event in a recurring series whose content differs from the original recurring event.
- **Attendee (Attendee)**: a participant in an event; can be a user, group, meeting room resource, external email address, etc. Each attendee has an independent RSVP status.
- **Response status (RSVP)**: the attendee's response to an event invitation (accept/decline/tentative).
- **Free/busy time (FreeBusy)**: query of a user's free/busy status within a given time range, used to coordinate meeting times.
- **Meeting room (Room)**: "room" means a "meeting room", not an ordinary room. When understanding and handling intent, map "room", including the user's-language word for an ordinary room, precisely to "meeting room" and its related operations.
- **Time block (Time Slot / Time Block)**: a **specific and definite** continuous time span (e.g. `14:00~15:00`). The documentation strictly distinguishes it from a general "time range/interval" such as "this afternoon" or "next week". Definite operations such as booking or querying available meeting rooms must be based on a definite "time block", not a vague "time range".

## Resource relationships

```
Calendar (calendar)
└── Event (event)
    ├── Attendee (attendee)
    └── Reminder (reminder)
```

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper for a frequent operation (`lark-cli calendar +<verb> [flags]`). Prefer the Shortcut for any operation that has one.

| Shortcut | Description |
|----------|------|
| [`+agenda`](references/lark-calendar-agenda.md) | View the agenda (today by default) |
| [`+create`](references/lark-calendar-create.md) | Create an event and invite attendees (ISO 8601 time) |
| [`+freebusy`](references/lark-calendar-freebusy.md) | Query free/busy information and rsvp status on the user's primary calendar |
| [`+room-find`](references/lark-calendar-room-find.md) | Find available meeting rooms for one or more **definite** time blocks (**do not call directly without a definite time; +suggestion is required first**) |
| [`+rsvp`](references/lark-calendar-rsvp.md) | Respond to an event (accept/decline/tentative) |
| [`+suggestion`](references/lark-calendar-suggestion.md) | Suggest multiple available time block options from an indefinite time or a time period |

## Meeting room rules

- **A meeting room is a kind of event attendee (resource attendee); it cannot exist on its own or be booked on its own without an event.**
- **Whenever the user's intent is "book/query/search available meeting rooms", it must be handled through the `references/lark-calendar-schedule-meeting.md` workflow.**
- The time input of `+room-find` must be a **definite time block**; it cannot search a time range.
- **Mandatory constraint: if the user asks only to "check meeting rooms" without giving a definite time, you must first call `+suggestion` to get available time blocks and then pass those time blocks to `+room-find` for a batch query. Guessing a time and calling `+room-find` blindly is strictly forbidden.**

## API Resources

```bash
lark-cli schema calendar.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli calendar <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### calendars

  - `create` — create a shared calendar
  - `delete` — delete a shared calendar
  - `get` — get calendar information
  - `list` — list calendars
  - `patch` — update calendar information
  - `primary` — get the user's primary calendar
  - `search` — search calendars

### event.attendees

  - `batch_delete` — remove event attendees
  - `create` — add event attendees
  - `list` — list event attendees

### events

  - `create` — create an event
  - `delete` — delete an event
  - `get` — get an event
  - `instance_view` — query the event view
  - `patch` — update an event
  - `search` — search events

### freebusys

  - `list` — query free/busy information for events on the primary calendar

## Permission table

| Method | Required scope |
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

**Note (mandatory):**
- When converting between date (time) strings and timestamps, you must use an external tool such as a system command or script code to ensure the conversion is accurate. Violating this causes serious logic errors!
