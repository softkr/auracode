---
name: lark-vc
version: 1.0.0
description: "Lark video meetings: query meeting records, get meeting notes deliverables (summary, to-dos, chapters, verbatim transcript). 1. Use this skill to query the number or details of meetings that have already ended (e.g. past dates｜ yesterday | last week | meetings already held today, etc.); use the lark-calendar skill to query meeting schedules that have not started yet. 2. Supports searching meeting records by filters such as keywords, time range, organizer, participants, and meeting room. 3. Use this skill when getting or organizing meeting notes."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli vc --help"
---

# vc (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Core concepts

- **Video meeting (Meeting)**: a Lark video meeting instance, identified by meeting\_id.
- **Meeting record (Meeting Record)**: the record generated after a video meeting ends; supports searching meeting rooms by filters such as keywords, time range, participants, organizer, and meeting room.
- **Meeting notes (Note)**: a structured document generated after a video meeting ends, comprising the meeting notes document (with summary, to-dos, chapters) and the verbatim transcript document.
- **Minutes**: generated from the recording of a Lark video meeting or from an audio/video file uploaded by the user; supports video/audio transcription and meeting notes, and is identified by minute\_token.
- **Meeting notes document (MainDoc)**: the main document of the AI smart meeting notes, containing the AI-generated summary and to-dos; corresponds to `note_doc_token`.
- **User meeting notes (MeetingNotes)**: a meeting notes document that the user linked to the meeting themselves; corresponds to `meeting_notes`. Returned only through the `--calendar-event-ids` path.
- **Verbatim transcript (VerbatimDoc)**: a sentence-by-sentence text record of the meeting, including speakers and timestamps.

## Core scenarios

### 1. Search meeting records
1. Only ended meetings can be searched; for future meetings that have not started yet, you must use the lark-calendar skill.
2. Meeting records can be searched only by filters such as keywords, time range, participants, organizer, and meeting room; you must tell the user about unsupported filters.
3. When the search returns multiple results, you must fetch the paginated data and not miss any meeting record.

### 2. Organize meeting notes
1. When organizing meeting notes documents, by default it is enough to give the meeting notes document and verbatim transcript links; there is no need to read the content of the meeting notes document or verbatim transcript.
2. Read the document to get its content only when the user clearly asks for the summary, to-dos, or chapter deliverables in the meeting notes document.
3. When reading the content of smart meeting notes (`note_doc_token`), the **first `<whiteboard>`** tag of the meeting notes document is the cover image (an AI-generated visualization of the summary), so you should also download it and show it to the user:
```bash
# 1. Read the meeting notes content
lark-cli docs +fetch --doc <note_doc_token>
# 2. Extract the token of the first <whiteboard token="xxx"/> from the returned markdown
# 3. Download the cover image into the artifact directory (same directory as the verbatim transcript, keeping deliverables together)
#    Not all meeting notes have a cover whiteboard; skip if there is no <whiteboard> tag
lark-cli docs +media-download --type whiteboard --token <whiteboard_token> --output ./artifact-<title>/cover
```
> **Deliverable directory rule**: put all deliverables downloaded for the same meeting (cover image, verbatim transcript, etc.) together under the `artifact-<title>/` directory; do not scatter them in the current working directory.

> **Meeting notes related documents — choose according to user intent:**
> - `note_doc_token` → **AI smart meeting notes** (AI summary + to-dos + chapters)
> - `meeting_notes` → **meeting notes linked by the user** (a document the user linked to the meeting themselves, returned only through the `--calendar-event-ids` path)
> - `verbatim_doc_token` → **verbatim transcript** (complete sentence-by-sentence record including speakers and timestamps) — use when the user says "verbatim transcript", "full record", or "who said what"
> - When the user says "meeting notes", "summary", or "meeting notes content", return both `note_doc_token` and `meeting_notes` (if present)
> - If the user intent is unclear, show all document links and let the user choose instead of deciding for them

### 3. Meeting notes document and verbatim transcript links
1. Meeting notes documents, verbatim transcript documents, and linked shared documents are returned as document Tokens by default.
2. If you only need basic information such as document name and URL, query with `lark-cli drive metas batch_query`
```bash
# Check how to use the command
lark-cli schema drive.metas.batch_query

# Batch query basic document information: at most 10 documents at a time
lark-cli drive metas batch_query --data '{"request_docs": [{"doc_type": "docx", "doc_token": "<doc_token>"}], "with_url": true}'
```
3. If you need the document content, use `lark-cli docs +fetch`.
```bash
# Fetch document content
lark-cli docs +fetch --doc <doc_token>
```

## Resource relationships

```
Meeting (video meeting)
├── Note (meeting notes)
│   ├── MainDoc (AI smart meeting notes document, note_doc_token)
│   ├── MeetingNotes (meeting notes document linked by the user, meeting_notes)
│   ├── VerbatimDoc (verbatim transcript, verbatim_doc_token)
│   └── SharedDoc (document shared during the meeting)
└── Minutes ← identified by minute_token, obtained from meeting_id via +recording
    ├── Transcript (text record)
    ├── Summary (summary)
    ├── Todos (to-dos)
    └── Chapters (chapters)
```

> **Note**: `+search` can only query past meetings that have already ended. To query upcoming schedules, use [lark-calendar](../lark-calendar/SKILL.md).
>
> **Priority**: when the user searches for past meetings, you must prefer `vc +search` over `calendar events search`. Calendar search targets schedules, while vc search targets records of ended meetings and can filter by participants, organizer, meeting room, and so on.
>
> **Routing rule**: if the user asks about "meetings that were held", "what meetings were held today", "meetings attended recently", "ended meetings", or "past meeting records", prefer `vc +search`. Prefer [lark-calendar](../lark-calendar/SKILL.md) only when querying future schedules, upcoming meetings, or the agenda.
> 
> **Special case**: when the user asks "what meetings are there today", query the records of meetings already held today with `vc +search`, at the same time query the meetings of today that have not started yet with the lark-calendar skill, and show them after merging them into one.

## Shortcuts (recommended first)

Shortcuts are high-level wrappers of common operations (`lark-cli vc +<verb> [flags]`). For an operation that has a Shortcut, prefer it.

| Shortcut | Description |
|----------|------|
| [`+search`](references/lark-vc-search.md) | Search meeting records (requires at least one filter) |
| [`+notes`](references/lark-vc-notes.md) | Query meeting notes (via meeting-ids, minute-tokens, or calendar-event-ids) |
| [`+recording`](references/lark-vc-recording.md) | Query minute_token from meeting-ids or calendar-event-ids |

- When using the `+search` command, you must read [references/lark-vc-search.md](references/lark-vc-search.md) to learn the search parameters and return value structure.
- When using the `+notes` command, you must read [references/lark-vc-notes.md](references/lark-vc-notes.md) to learn the query parameters, deliverable types, and return value structure.
- When using the `+recording` command, you must read [references/lark-vc-recording.md](references/lark-vc-recording.md) to learn the query parameters and return value structure.

## API Resources

```bash
lark-cli schema vc.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli vc <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### meeting

  - `get` — Get meeting details (topic, time, participants, note_id)

```bash
# Get basic meeting information: participant list not included
lark-cli vc meeting get --params '{"meeting_id": "<meeting_id>"}'


# Get basic meeting information: participant list included
lark-cli vc meeting get --params '{"meeting_id": "<meeting_id>", "with_participants": true}'
```

### minutes (cross-domain; for details, see [lark-minutes](../lark-minutes/SKILL.md))

  - `get` — Get basic Minutes information (title, duration, cover). To query the meeting notes **content**, use `+notes --minute-tokens <minute-token>`

## Permission table

| Method | Required scope |
|------|-----------|
| `+notes --meeting-ids` | `vc:meeting.meetingevent:read`、`vc:note:read` |
| `+notes --minute-tokens` | `vc:note:read`、`minutes:minutes:readonly`、`minutes:minutes.artifacts:read`、`minutes:minutes.transcript:export` |
| `+notes --calendar-event-ids` | `calendar:calendar:read`、`calendar:calendar.event:read`、`vc:meeting.meetingevent:read`、`vc:note:read` |
| `+recording --meeting-ids` | `vc:record:readonly` |
| `+recording --calendar-event-ids` | `vc:record:readonly`、`calendar:calendar:read`、`calendar:calendar.event:read` |
| `+search` | `vc:meeting.search:read` |
| `meeting.get` | `vc:meeting.meetingevent:read` |
