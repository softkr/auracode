
# minutes +download

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Download the audio/video media file of Minutes locally, or get a download link valid for 1 day. Read-only operation.

Shortcut for this skill: `lark-cli minutes +download`.

## Commands

```bash
# Download the audio/video file of a single Minutes
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c

# Specify the output path
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --output ./meeting.mp4

# Only get the download link (valid for 1 day) without downloading the file
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --url-only

# Batch download multiple Minutes
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c,obcnexa7814k4t41c446fzwj

# Batch download into a specified directory
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c,obcnexa7814k4t41c446fzwj --output ./downloads

# Preview the API call
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--minute-tokens <tokens>` | Yes | Minutes Token; comma-separated for batch processing (up to 50) |
| `--output <path>` | No | Output path: a file path for a single token, a directory for batch (default: current directory) |
| `--overwrite` | No | Overwrite existing output files |
| `--url-only` | No | Return only the download link without downloading the file |
| `--dry-run` | No | Preview the API call without executing |

## Core constraints

### 1. Minutes transcription must be complete

Audio/video files can be downloaded only after Minutes transcription finishes. If the Minutes are not ready yet, the API returns error `2091003`.

### 2. Download links are valid for 1 day

Links returned by `--url-only` are valid for 1 day; once expired, you must fetch them again.

### 3. Rate limit

The API is limited to 5 calls per second, so pace batch downloads.

### 4. Required permissions

| Identity | Required permission |
|------|---------|
| user / bot | `minutes:minutes.media:export` |

## Output

### Download mode (default)

```json
{
  "saved_path": "Interview 1 & Case study.mp4",
  "size_bytes": 52428800
}
```

| Field | Description |
|------|------|
| `saved_path` | Local path where the file was saved |
| `size_bytes` | File size (bytes) |

### URL mode (--url-only)

```json
{
  "download_url": "https://..."
}
```

| Field | Description |
|------|------|
| `download_url` | Media file download link (valid for 1 day) |

## How to get the minute_token

| Source | How to get it |
|------|---------|
| Minutes URL | Extract from the end of the URL, e.g. `https://sample.feishu.cn/minutes/obcnq3b9jl72l83w4f149w9c` → `obcnq3b9jl72l83w4f149w9c` |
| Query Minutes meta information | `lark-cli minutes minutes get --params '{"minute_token": "obcn..."}'` |
| Query meeting notes | The Minutes token linked in the result of `lark-cli vc +notes --meeting-ids <id>` |

## Common errors and fixes

| Symptom | Error code | Root cause | Fix |
|---------|--------|---------|---------|
| Invalid parameter | 2091001 | minute_token format is invalid | Check that the token is complete (24 characters) |
| Resource not found | 2091002 | Token does not exist | Confirm the minute_token is correct |
| Minutes not ready yet | 2091003 | Transcription incomplete | Retry after transcription finishes |
| Resource deleted | 2091004 | Minutes were deleted | Check that the Minutes file still exists |
| Insufficient permission | 2091005 | No read permission | Check that you have access to the Minutes |
| `missing required scope(s)` | — | The app lacks permission | Run `auth login --scope "minutes:minutes.media:export"` |

## Tips

- Audio/video files can be large, and downloads have no fixed timeout (the user cancels with Ctrl+C).
- If `--output` is not specified, the original Minutes title is used as the file name (e.g. `Office Oncall Process 2.0 Briefing.mp4`).
- To get the meeting notes content of Minutes (transcript, AI summary, etc.), use [vc +notes](../../lark-vc/references/lark-vc-notes.md).

## See also

- [lark-minutes](../SKILL.md) — All Minutes commands
- [lark-vc-notes](../../lark-vc/references/lark-vc-notes.md) — Query meeting notes
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
