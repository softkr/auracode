# calendar +room-find

> **Prerequisite:** read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) first.

Query/search available meeting rooms for one or more time blocks. A meeting room is a resource-type attendee of an event and cannot be booked on its own without an event.

Required scopes: ["calendar:calendar.free_busy:read"]

## Applicable scenarios

- When one or more candidate time blocks are already decided and you need to find available meeting rooms

## Commands

```bash
lark-cli calendar +room-find \
  --slot "2026-03-27T14:00:00+08:00~2026-03-27T15:00:00+08:00" \
  --slot "2026-03-27T16:00:00+08:00~2026-03-27T17:00:00+08:00" \
  --attendee-ids "ou_xxx,ou_yyy" \
  --city "Seoul" \
  --building "Gangnam Tower B" \
  --floor "F2" \
  --event-rrule "FREQ=DAILY;INTERVAL=1"
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--slot <start~end>` | Yes | Time block to query. The format must be `start time~end time`. If there are multiple candidate time blocks, this parameter can be passed repeatedly. |
| `--city <text>` | No | Hard constraint on the city of the meeting room. Extract it **only** when the user explicitly names a specific city (e.g. Seoul, Busan); associating or filling it in on your own from a campus or building name is **strictly forbidden**. |
| `--building <text>` | No | Hard constraint on the building of the meeting room. Holds office/campus/building descriptions below city level and above floor level.|
| `--floor <text>` | No | Used only to filter by the floor of the meeting room. Normalize first, then pass the standard value; e.g. unify `floor 2` / `second floor` / `2F` to `F2`. Note: this parameter filters floors only; do not mix in a zone location (e.g. "Zone A") or a specific meeting room number. |
| `--room-name <text>` | No | Hard constraint on the meeting room name. Use only when the user explicitly mentions a meeting room's proper name or number (e.g. "Jupiter", "02"). Prefer passing the standard name with suffixes and redundancy removed, e.g. `Jupiter meeting room` → `Jupiter`, `meeting room 02` / `02 meeting room` → `02`. |
| `--min-capacity <n>` | No | Minimum capacity of the meeting room. When the user states the number of attendees or a requirement such as "holds at least N people", extract the number into this parameter; it must be a positive integer. |
| `--max-capacity <n>` | No | Maximum capacity of the meeting room. Used to filter out overly large spaces; must be a positive integer. |
| `--attendee-ids <id_list>` | No | List of attendee IDs. Supports user IDs (`ou_` prefix) and group IDs (`oc_` prefix); separate multiple IDs with commas. |
| `--event-rrule <rrule>` | No | Recurrence rule of a recurring event. See rfc5545 for how to set it. **[⚠️Note: the system does not support COUNT at all. To limit the number of repetitions, you must convert it to UNTIL]**. Example value: "FREQ=DAILY;INTERVAL=1" |
| `--timezone <tz>` | No | Time zone of the event being booked, as explicitly mentioned in the conversation (default: the user's device time zone, e.g. `Asia/Shanghai`) |

## Rules

- For multiple `--slot` values, the CLI calls the single time block API concurrently and merges the results into one output
- The time input of `+room-find` must be a **definite time block**; it is not a time range search.
- For a recurring event, you must verify that the returned `reserve_until_time` (the latest time the meeting room can be booked) covers the recurrence range of `event-rrule`.
- Extract `--city` only when the user explicitly names a city. Do not fill in the city automatically from a place name alone, such as `Seongsu office`, `Pangyo campus`, or `Mapo office`.
- If `--city` has already been extracted, do not repeat the city prefix in `--building`. For example, if the user says `Seoul Gangnam Tower B`, extract `--city "Seoul"` and `--building "Gangnam Tower B"`; do not pass `Seoul Gangnam Tower B` whole into `--building`.
- Keep only one standard value per semantic slot. For example, if the user says "floor 2", convert it to `--floor "F2"`; passing duplicate floor information such as `floor 2 F2` is **forbidden**.
- The order of parameter classification is `city/building/floor` > `floor + room-name` compound expressions > `room-name`. If a short word looks more like a floor/zone location (e.g. `2L`, `2F`), put it into `--floor` first and do not default it to `--room-name`. An expression such as `Gangnam floor 2` is usually split into `--building "Gangnam"` and `--floor "F2"`.
- Normalize meeting room names lightly: extract `Jupiter meeting room` as `--room-name "Jupiter"`, and `meeting room 02` / `02 meeting room` as `--room-name "02"`.
- Split compound meeting room numbers into structured information first: if the floor and room number can be reliably identified in expressions such as `F3-05` / `F5-07` / `3F-08`, extract `--floor "F3"` + `--room-name "05"`, `--floor "F5"` + `--room-name "07"`, `--floor "F3"` + `--room-name "08"`; do not put the whole string into `--room-name`.
- Even when meeting room search filters are given, the returned results are **not guaranteed** to match the search terms literally. Adjacent floors may be recommended as well. For example, when the user searches for `floor 2` and there is no free meeting room on `floor 2`, nearby candidates on `floor 3` may be returned. Do not misjudge this as an API anomaly.

## Output format

**Organize the returned candidate meeting rooms into an easy-to-read structured layout and show it to the user. Showing the time and meeting room name on the same line is strictly forbidden; you must use separate lines and a numbered list to present the available meeting rooms. Piling them into one block of plain text is strictly forbidden.**

```text
## 2026-03-27 Friday

[Option 1] 14:00 - 15:00
  Available meeting rooms:
  1. Gangnam Tower B-F2-02🎦(7 people)
  2. Gangnam Tower B-F3-05🎦(11 people)

💡 Reply with the option number you prefer and the number of the meeting room, and I will complete the booking for you.
```

> **AI behavior guidelines:**
> - **Show time blocks and meeting rooms in a structured way**: by default use a "time block -> meeting room candidates" hierarchy. **Printing the time and meeting room name on the same line is strictly forbidden**. Present the available meeting rooms as a clearly line-separated list and ask the user directly for their preference. By default show the full `room_name` as is; do not shorten, truncate, or rewrite it on your own, or replace the full name with just the floor and room number.
> - **`room_name` must be passed through verbatim**: the meeting room name shown to the user must be the original `room_name` value returned by the CLI/API. Do not extract the floor, room number, capacity, or video capability and reassemble a new name; do not paraphrase, abbreviate, strip prefixes or suffixes, or keep only an "easy to read" summary name.
> - **For recurring events, state the blocking reason and shorten automatically**: if a candidate meeting room's `reserve_until_time` cannot cover the whole recurring event, you **must** clearly tell the user until when that room can be booked at most. If the user confirms they still want that room, you must **automatically shorten** the end time of the event's recurrence rule to that `reserve_until_time`, to prevent the room booking from failing. You cannot proceed with the original rule as is.
> - **Explain recommendation results correctly**: if the returned results do not literally match the user's input conditions, first explain that recommended candidates at nearby locations or with similar conditions may be returned; do not immediately judge it an anomaly.
> - **Reduce the user's input effort by default**: proactively let the user know they do not need to give detailed meeting room search conditions up front. Once the time block is decided, the user simply saying "I want to book a meeting room" is enough; query candidates with the current information first. Only when the user is not satisfied with the results, guide them to add more specific building, floor, room name, or capacity conditions.

**Field descriptions:**

| Field name | Description |
| :--- | :--- |
| `room_id` | Unique identifier of the meeting room, used to add it as a meeting room attendee when creating the event later. |
| `room_name` | Meeting room name. By default show it to the user in full exactly as returned; do not shorten, truncate, or rewrite it on your own, and do not replace the original value with a floor and room number summary. |
| `capacity` | Maximum capacity of the meeting room. |
| `reserve_until_time` | Latest point in time for which the meeting room can currently be booked; used to verify whether a recurring event exceeds the limit. |

## See also

- [lark-calendar-create](lark-calendar-create.md)
- [lark-calendar-suggestion](lark-calendar-suggestion.md)
- [lark-calendar](../SKILL.md) — complete calendar API
