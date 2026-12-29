---
name: lark-workflow-meeting-summary
version: 1.0.0
description: "Meeting notes organizing workflow: gathers the meeting notes of a specified period and generates a structured report. Use when the user wants to organize meeting notes, generate a weekly meeting report, or review the content of meetings over a period."
metadata:
  requires:
    bins: ["lark-cli"]
---

# Meeting notes summary workflow

**CRITICAL — before starting, you MUST first read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md) with the Read tool. It covers authentication and permission handling**. Then read [`../lark-vc/SKILL.md`](../lark-vc/SKILL.md) to understand the meeting notes operations.

## Applicable scenarios

- "Organize the meeting notes from this week" / "Summarize recent meetings" / "Make a weekly meeting report"
- "Show me what meetings I had today" / "Look back at what meetings were held over the past week"

## Prerequisites

**user identity** is the only one supported. If permissions are missing, supplement them following the canonical template in `cli-skills/lark-shared/SKILL.md` §Agent for initiating authentication on behalf of the user: if basic scopes (vc / drive common ones, etc.) are missing, first obtain the full recommended set with `--recommend`; if highly sensitive scopes outside the recommended set (`vc:meeting.search:read` etc.) are missing, add them incrementally with `--scope`. In both cases the agent itself handles it with `--no-wait --json` + background `--device-code`, and the user only clicks the authorization link.

## Workflow

```
{period} ─► vc +search ──► meeting list (meeting_ids)
                   │
                   ▼
               vc +notes ──► meeting notes document tokens
                   │
                   ▼
               drive metas batch_query meeting notes metadata
                   │
                   ▼
               Structured report
```

### Step 1: Determine the period

The default is the **past 7 days**. Inference rules: "today"→that day, "this week"→Monday of this week~now, "last week"→Monday of last week~Sunday of last week, "this month"→the 1st~now.

> **Note**: date conversion must call a system command (`date` etc.); do not calculate mentally. The period parameters must match the format the CLI actually requires (usually `YYYY-MM-DD` or ISO 8601).

### Step 2: Query meeting records

```bash
# The maximum page-size is 30
lark-cli vc +search --start "<YYYY-MM-DD>" --end "<YYYY-MM-DD>" --format json --page-size 30
```

- Splitting the period: the search period is at most 1 month. To search meetings over a longer period, split it into several queries of 1 month each.
- `--end` is a date that **includes that day** (so to query "today", set both start and end to today)
- `--format json` outputs JSON format. You are better at parsing JSON data.
- `--page-size 30` at most 30 items per page.
- If there is a `page_token`, you must keep paging and collect all `id` fields (meeting-id)

### Step 3: Get meeting notes metadata

1. Look up the meeting notes information linked to the meetings
```bash
lark-cli vc +notes --meeting-ids "id1,id2,...,idN"   
```
- Query the meeting notes with the `meeting-id` values collected in the previous step.
- Query at most 50 meeting notes entries at a time; beyond 50 you must split into multiple calls.
- Some meetings return `no notes available`; mark them as "no meeting notes" in the final output
- Record the `note_doc_token` (meeting notes document Token) and `verbatim_doc_token` (verbatim transcript document Token) of each meeting


2. Get the links to the meeting notes documents and verbatim transcript documents
```bash
# Check how to use the command
lark-cli schema drive.metas.batch_query

# Batch query meeting notes and verbatim transcript links: at most 10 documents at a time
lark-cli drive metas batch_query --data '{"request_docs": [{"doc_type": "docx", "doc_token": "<doc_token>"}], "with_url": true}'
```

### Step 4: Organize the meeting notes report

Choose the output format by period:

- **Single-day summary** ("today"/"yesterday"): use the title "Overview of meetings today" and list the meeting time, topic, meeting notes link, and verbatim transcript link for each meeting.
- **Multi-day/weekly report** ("this week"/"past 7 days" etc.): use the title "Weekly meeting notes report" and include overview statistics and per-meeting details.

### Step 5: Generate a document (optional, when the user asks)

Read [`../lark-doc/SKILL.md`](../lark-doc/SKILL.md) to learn the cloud document skill.

```bash
lark-cli docs +create --title "Meeting notes summary (<start> - <end>)" --markdown "<content>"
# Or append to an existing document
lark-cli docs +update --doc "<url_or_token>" --mode append --markdown "<content>"
```

## See also

- [lark-shared](../lark-shared/SKILL.md) — authentication, permissions (required reading)
- [lark-vc](../lark-vc/SKILL.md) — detailed usage of `+search`, `+notes`
- [lark-doc](../lark-doc/SKILL.md) — detailed usage of `+fetch`, `+create`, `+update`