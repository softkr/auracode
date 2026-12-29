---
name: lark-minutes
version: 1.0.0
description: "Lark Minutes: basic Minutes features. 1.List Minutes (by keyword/owner/participant/time range); 2.Get basic Minutes information (title, cover, duration, etc.); 3.Download Minutes audio/video files; 4.Get Minutes-related AI deliverables (summary, to-dos, chapters). Lark Minutes URL format: http(s)://<host>/minutes/<minute-token>"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli minutes --help"
---

# minutes (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Core concepts

- **Minutes**: generated from Lark video meeting recordings or user-uploaded audio/video files, identified by `minute_token`.
- **Minutes Token (minute\_token)**: the unique identifier of Minutes, which can be extracted from the end of the Minutes URL (e.g. `obcnq3b9jl72l83w4f14xxxx` in `https://*.feishu.cn/minutes/obcnq3b9jl72l83w4f14xxxx`). If the URL has extra parameters (`?xxx` etc.), take only the last path segment.

## Core scenarios

### 1. Search Minutes

1. When the user says "my Minutes", "Minutes containing a certain keyword", or "Minutes from a certain period", prefer `minutes +search`.
2. Minutes records can be searched only with filters such as keyword, time range, participant, and owner; you must tell the user about filters that are not supported.
3. When there are multiple search results, you MUST fetch the paginated data and not miss a single Minutes record.
4. For a meeting's Minutes, first find the meeting with [vc +search](../lark-vc/references/lark-vc-search.md), then get the `minute_token` with [vc +recording](../lark-vc/references/lark-vc-recording.md) as needed.


### 2. View basic Minutes information

1. When the user only needs to check basic information of specific Minutes such as title, cover, duration, owner, or URL, use `minutes minutes get`.
2. If the user gives a Minutes URL, first extract the `minute_token` from the end of the URL, then call `minutes minutes get`.
3. If the user's intent is unclear, by default provide the basic meta information first so they can confirm whether these are the Minutes they want.

> Use `lark-cli schema minutes.minutes.get` to see the full return structure. Core fields: `title` (title), `cover` (cover URL), `duration` (duration, milliseconds), `owner_id` (owner ID), `url` (Minutes link).

### 3. Download Minutes audio/video files

1. Download Minutes audio/video files locally, or get a download link valid for 1 day. For details see [minutes +download](references/lark-minutes-download.md).
2. `minutes +download` handles only audio/video media files.
3. When the user only wants a shareable download address, use `--url-only`; to get a local file, download directly.

> **Note**: `+download` handles only audio/video media files. If the user needs meeting notes content such as the transcript, summary, to-dos, or chapters, use [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md).

### 4. Get the Minutes transcript, summary, to-dos, and chapters

1. When the user says "the transcript of these Minutes", "summary", "to-dos", or "chapters", it is **outside the scope of this skill**.
2. Get the corresponding meeting notes deliverables with [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md).
3. If the current context already has a `minute_token`, pass it directly to `vc +notes`; if there is only a Minutes URL, extract the `minute_token` first.

```bash
# Get meeting notes deliverables with minute_token (transcript, summary, to-dos, chapters)
lark-cli vc +notes --minute-tokens <minute_token>
```

> **Cross-skill routing**: meeting notes content such as the transcript, AI summary, to-dos, and chapters is provided by the `+notes` command of [lark-vc](../lark-vc/SKILL.md)

## Resource relationships

```text
Minutes ← identified by minute_token
├── Metadata (title, cover, duration, owner, url) → minutes minutes get
└── MediaFile (audio/video file) → minutes +download
```

> **Capability scope**: `minutes` handles **searching Minutes, viewing basic meta information, and downloading audio/video files**.
>
> **Routing rules**:
>
> - When the user says "Minutes list / search Minutes / Minutes for a certain keyword" → `minutes +search`
> - When the user only wants to see "my Minutes / Minutes from a certain period / Minutes list", use this skill directly without going through [lark-vc](../lark-vc/SKILL.md) first
> - If the user also mentions "meeting / conference / having a meeting / a certain meeting", then even if "Minutes" is mentioned too, first find the meeting with [lark-vc](../lark-vc/SKILL.md), then get the `minute_token` with [vc +recording](../lark-vc/references/lark-vc-recording.md)
> - When the user says "my Minutes / Minutes I own / Minutes I participated in", the corresponding filter can be mapped to `me`. `me` means the current user
> - If results span multiple pages, keep paging with `page_token` until you confirm there are no more results
> - `minutes +search` returns at most `200` results per call. There is no fixed upper limit on the total number of results
> - When the user says "the title / duration / cover / link of these Minutes" → `minutes minutes get`
> - When the user says "download the video / audio / media file of these Minutes" → `minutes +download`
> - When the user says "the transcript / summary / to-dos / chapters of these Minutes" → use [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md)

## Shortcuts (recommended first)

A shortcut is a high-level wrapper around a common operation (`lark-cli minutes +<verb> [flags]`). Prefer the shortcut for any operation that has one.

| Shortcut                                           | Description                                                       |
| -------------------------------------------------- | --------------------------------------------------------------- |
| [`+search`](references/lark-minutes-search.md)     | Search minutes by keyword, owners, participants, and time range |
| [`+download`](references/lark-minutes-download.md) | Download audio/video media file of a minute                     |

- When using the `+search` command, you MUST read [references/lark-minutes-search.md](references/lark-minutes-search.md) to understand the search parameters and return structure.
- When using the `+download` command, you MUST read [references/lark-minutes-download.md](references/lark-minutes-download.md) to understand the download parameters and return structure.

<!-- AUTO-GENERATED-START — managed by gen-skills.py, do not edit manually -->

## API Resources

```bash
lark-cli schema minutes.<resource>.<method>   # MUST check the parameter structure before calling the API
lark-cli minutes <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### minutes

- `get` — Get Minutes information

## Permission table

| Method            | Required scope                     |
| ------------- | ------------------------------ |
| `+search`     | `minutes:minutes.search:read`  |
| `minutes.get` | `minutes:minutes:readonly`     |
| `+download`   | `minutes:minutes.media:export` |

<!-- AUTO-GENERATED-END -->
