# Workflow for booking events/meetings and querying/searching available meeting rooms

## CRITICAL execution summary (execute by this skeleton first, then see the detailed rules below)

- **By default act as a smart assistant, not a form filler.** Fill in directly whatever defaults can be filled from context, and do not drag the user into form-style Q&A.
- **Fill in defaults first, then determine whether the time is definite.** Defaults include the title, attendees, duration, and the default time range when "there is no time information at all".
- **Ask the user a follow-up question first only in these three cases**: there is a time conflict, the search results cannot be uniquely determined, or the time expression itself is ambiguous.
- **Definite time**: if a meeting room is needed, run `+room-find` first; then use `+freebusy` to check the attendees' free/busy status. If there is a conflict, explain the conflict first, then let the user decide whether to keep the current time or switch to `+suggestion`.
- **Vague time or no time information**: first produce candidate time blocks with `+suggestion`. If a meeting room is needed, pass those time blocks to `+room-find` in a batch and show "candidate times + the meeting rooms available for each" all at once for the user to choose.
- **BLOCKING REQUIREMENT: Whenever a time option (vague time / no time) or meeting room option (meeting room needed) has to be chosen, you must first show the choices to the user and wait for explicit confirmation. Creating the event by calling `+create` directly without user confirmation is absolutely forbidden.**
- **After the user selects a candidate time block returned by `+suggestion`, do not call `+freebusy` again.** Once the user confirms, proceed directly to `+create`.
- **When the user says "check meeting rooms", "find a meeting room", or "search for free meeting rooms", the default intent is querying meeting room availability, not searching the meeting room resource list.**
- **You must execute in order.** Do not skip the two preliminary steps "fill in defaults" and "determine whether the time is definite".

> **💡 Core principle: act as a smart assistant and make full use of the default-value rules (default title, duration, attendees, etc.) to fill in information automatically. Avoid as much as possible interrupting often and asking the user back like a "form filler"; ask only for conflicts that require a decision or cases that cannot be uniquely determined.**

## Strictly forbidden behavior

- **Calling a command directly without reading the corresponding subcommand document (e.g. `lark-calendar-room-find.md`, `lark-calendar-suggestion.md`) is strictly forbidden!** You must read the document first to learn the latest parameter requirements and rules.
- **Calling `+room-find` directly when the user asks only to "check meeting rooms" without giving a definite time is strictly forbidden!** You must first default to a reasonable time range, call `+suggestion` to get candidate time blocks, and then pass those time blocks to `+room-find`.
- **When the user has given no time at all, do not immediately ask back "when would you like to book".** Fill in a reasonable time range first, then proceed with `+suggestion`.
- **In the "meeting room needed + vague time" case, do not have the user pick only the time first.** First batch-query the available meeting rooms for each candidate time, then let the user complete the choice in one go.
- **Do not call `+freebusy` again after the user has already selected a `+suggestion` candidate time.**
- **Do not fill in the city automatically from a campus/office name alone when the user has not explicitly named a city.**
- **When a time option or meeting room option has to be chosen (vague time, no time, meeting room needed), calling `+create` on your own to create an event without user confirmation is strictly forbidden.**

## Applicable scenarios

- "Set up a meeting for me"
- "Find time next week for a meeting with XX"
- "Book a meeting room for me"
- "Find/search for an available meeting room for me"
- "Recommend a meeting room I used to use often"
- "Check which meeting rooms are available tomorrow afternoon"
- "Book an event/calendar for 3 PM tomorrow"

## Core concepts

- **A meeting room is a kind of event attendee (attendee / resource); it cannot be booked on its own without an event.** 
- **To book or find a meeting room, the time block must be decided first.** After recommending available meeting rooms, naturally guide the user to complete the final **event booking**.

## CRITICAL constraints

- **Before calling any specific CLI subcommand (such as `+room-find`, `+suggestion`, `+freebusy`, `+create`), you must first read its corresponding Markdown document.** Do not assemble command parameters from memory alone, so that each command's latest business constraints and format rules are met.
- **When the user says things like "check meeting rooms", "find a meeting room", or "search for free meeting rooms", the default intent is querying meeting room availability, not searching the meeting room resource list.**
- **You must complete the task strictly in the step order of the [workflow] below. In particular, when querying meeting rooms alone without a definite time, you must first enter the "vague time / no time information" branch and call `+suggestion`.**

## Workflow

### 1. Infer defaults intelligently
Infer the following information intelligently to avoid asking the user frequently:

- **Title**: generate automatically from context, e.g. "Alignment sync", "Requirements discussion"; if it cannot be inferred, the default is "Meeting"
- **Attendees**: unless other people are explicitly specified, the default attendee is only **the user**
- **Duration**: infer dynamically from the meeting type and context; if it cannot be inferred, default to 30 minutes
- **No time information at all**: by default infer a reasonable range (e.g. "today" or "within two days") and enter the time suggestion flow; do not ask the user

When searching for a specific attendee (person or group) returns multiple results that cannot be uniquely determined, you must ask the user to choose and confirm, and record that preference as long-term memory so it can be recognized automatically later.

### 2. Determine whether the time is definite

Handle two cases:

- **Definite time**: e.g. "3 PM tomorrow"
- **Vague time**: e.g. "tomorrow afternoon", "find a time next week"

### 3. Definite time

When the time is definite, first determine whether a meeting room is needed, and if so, query meeting rooms in advance. Then check whether there is a time conflict.
For details, see [`+room-find`](./lark-calendar-room-find.md) and [`+freebusy`](./lark-calendar-freebusy.md).

```bash
# 1. If a meeting room is needed, query meeting rooms in advance
lark-cli calendar +room-find \
  --slot "<start>~<end>" \
  --attendee-ids "<ids>" \
  --city "<city>" \
  --building "<building>" \
  --floor "<F2>" \
  --room-name "<room_name>"

# 2. Query free/busy for the current user and other attendees
# (With multiple attendees, call once for each: --user-id "<ou_xxx>")
lark-cli calendar +freebusy --start "<start>" --end "<end>"
```

Rules:

- **Handling too many attendees or attendees that include groups**:
  - When there are too many attendees (e.g. more than 5), to avoid taking a long time, you only need to query the free/busy status of the **current user (yourself)** and a few key people.
  - When the attendees include a **group**, there is no need to expand the group members to query their free/busy status.
- **If there is no conflict**: directly let the user choose a meeting room (if needed), then call `calendar +create` to create the event
- **If there is a conflict**: you must first explain the conflict and ask the user whether to keep this time or switch to another
  - **If they say to change the time**: drop the current time, switch to the [vague time] flow, and call `+suggestion` to recommend several available time blocks
  - **If they say to keep this time**: directly let the user choose a meeting room (if needed), then call `calendar +create` to create the event
- Split location information into structured fields first: extract `--city` only when the user explicitly names a city, and do not repeat the city prefix in `--building`.
- The order of parameter classification must be `city/building/floor` > `floor + room-name` compound expressions > `room-name`. Treat short words that look more like a floor or zone location, such as `2L` and `2F`, as `--floor` first; do not treat them as `--room-name` by default. An expression such as `Gangnam floor 2` is usually split into `--building "Gangnam"` and `--floor "F2"`.
- Normalize meeting room names lightly: `Jupiter meeting room` -> `--room-name "Jupiter"`; `meeting room 02` / `02 meeting room` -> `--room-name "02"`.
- If the floor and meeting room number can be reliably identified in compound expressions such as `F3-05` / `F5-07` / `3F-08`, extract them as `--floor + --room-name` first; do not lump the whole string into `--room-name`.

### 4. Vague time or no time information

First call:
For details, see [`+suggestion`](./lark-calendar-suggestion.md). If a meeting room is needed, also use [`+room-find`](./lark-calendar-room-find.md).

```bash
lark-cli calendar +suggestion \
  --start "<range_start>" \
  --end "<range_end>" \
  --attendee-ids "<ids>" \
  --duration-minutes <n> \
  --event-rrule "<rrule>"
```

Rules:

- If the user gave no time information at all, first default to a reasonable range and then call `+suggestion`
- **When no meeting room is needed**: after getting several recommended time blocks, show the candidate times to the user directly and create the event once the user confirms.
- **When a meeting room is needed**: after getting several candidate time blocks, **do not rush to have the user pick a time**. First pass these time blocks to `calendar +room-find` all at once to batch-query available meeting rooms, then show the [candidate times] and the [corresponding lists of available meeting rooms] in a structured layout on separate lines so the user can complete the choice in one go. (**Note: even if the user initially said only "check meeting rooms" with no time, you must still reach this step: run suggestion first and then room-find**).
- Once the user selects a time block returned by `+suggestion`, **there is no need to call `+freebusy` again**

### 5. Resolving ambiguity and building long-term memory

For the user's own habits of expressing time, or ambiguous time situations, drawing conclusions on your own is strictly forbidden. Typical examples:

- "after I get to work"
- "before I leave work"
- 12-hour clock expressions that do not make clear whether it is AM or PM

Handling rules:

- Proactively clarify the actual intent instead of guessing on your own
- When the user clarifies, keep such personalized definitions as long-term preferences so that similar expressions can be understood directly afterwards

### 6. Recurring events

If the current meeting is a recurring event, you must also pass `--event-rrule` when calling `+room-find`.

You must check the following in the returned results:

- `reserve_until_time`

If a candidate meeting room's booking limit is earlier than the range covered by the recurrence rule, **do not create it with the original rule as is**. Do the following:

- Clearly explain to the user until when that meeting room can be booked at most.
- If the user confirms they still want that room, you must **automatically shorten the end time of the event's recurrence rule** to that `reserve_until_time`, to prevent the room booking from failing.

### 7. Create the event

Once the user confirms, call:
For details, see [`+create`](./lark-calendar-create.md).

```bash
lark-cli calendar +create \
  --summary "..." \
  --start "<start>" \
  --end "<end>" \
  --attendee-ids "ou_xxx,oc_xxx,omm_xxx"
```

Rules:
- If a meeting room is needed, put the selected `room_id` into `--attendee-ids`
- When showing meeting room candidates, you must keep the full original `room_name` value returned by the CLI/API. Adding an "inference note" is allowed, but replacing the original value with a summary name, a floor and room number, or a name reassembled from capacity/video tags is forbidden

## Recommendations for presenting to the user

When showing the user multiple time blocks and the multiple meeting rooms for each, you **must lay them out in a structured, clear format**. **Showing the time and meeting room name on the same line is strictly forbidden**; you must use separate lines and a numbered list to present the available meeting rooms. Piling all the information into one block of plain text is strictly forbidden.

**Recommended display format for reference:**

```text
## 2026-03-27 Friday

[Option 1] 14:00 - 15:00 (all attendees free)
  Available meeting rooms:
  1. Gangnam Tower B-F2-02🎦(7 people)
  2. Gangnam Tower B-F2-05🎦(10 people)

[Option 2] 16:00 - 17:00 (all attendees free)
  Available meeting rooms:
  1. Gangnam Tower B-F3-01🎦(6 people)
  2. Gangnam Tower B-F3-06🎦(8 people)

💡 Reply with the option number you prefer and the number of the meeting room, and I will complete the booking for you.
```

## See also

- [lark-calendar-room-find.md](./lark-calendar-room-find.md)
- [lark-calendar-freebusy.md](./lark-calendar-freebusy.md)
- [lark-calendar-suggestion.md](./lark-calendar-suggestion.md)
- [lark-calendar-create.md](./lark-calendar-create.md)
- [lark-shared](../../lark-shared/SKILL.md)
- [lark-calendar](../SKILL.md)
