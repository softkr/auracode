
# vc +recording

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Look up the corresponding minute_token by meeting_id or calendar_event_id. This is the bridge command between the VC domain and the Minutes domain. Read-only operation.

Shortcut for this skill: `lark-cli vc +recording`.

## Commands

```bash
# Query by meeting ID (comma-separated for batch processing, up to 50)
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28,69xxxxxxxxxxxxx29

# Query by calendar event ID
lark-cli vc +recording --calendar-event-ids xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx_0

# Output format
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28 --format json

# Preview the API call
lark-cli vc +recording --meeting-ids 69xxxxxxxxxxxxx28 --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--meeting-ids <ids>` | One of two | Meeting IDs, comma-separated for batch processing |
| `--calendar-event-ids <ids>` | One of two | Calendar event IDs, comma-separated for batch processing |
| `--format <fmt>` | No | Output format: json (default) / pretty / table / ndjson / csv |
| `--dry-run` | No | Preview the API call without executing |

## Core constraints

### 1. The two parameters are mutually exclusive

Only one input method can be specified at a time. Passing both raises an error.

### 2. Only user identity is supported

This command supports only the `user` identity; complete `lark-cli auth login` before use. A user token can only query recordings you have permission for.

### 3. Batch limit

At most 50 IDs can be passed at once.

### 4. The recording must be complete

A recording can be queried only after it has finished generating. Recordings with a duration < 5 seconds may not produce a file.

## Output

Returns a `recordings` array, and each record includes the following:

| Field | Description |
|------|------|
| `meeting_id` | Meeting ID |
| `calendar_event_id` | Calendar event ID (only on the `--calendar-event-ids` path) |
| `minute_token` | Minutes Token parsed from the recording URL |
| `recording_url` | Recording URL |
| `duration` | Recording length (milliseconds) |
| `error` | Error information (present only when the query fails) |

## How to obtain the input parameters

| Input parameter | How to obtain it |
|---------|---------|
| `meeting_id` | Search past meetings with `lark-cli vc +search` and use the `id` field in the results |
| `calendar_event_id` | View the schedule with `lark-cli calendar +agenda` and use the `event_id` field in the results |

## Agent combination scenarios

### Scenario 1: You know the meeting_id and want to download the recording

```bash
# Step 1: query the recording by meeting_id to get the minute_token
lark-cli vc +recording --meeting-ids xxx

# Step 2: download the Minutes file with the minute_token from the previous step
lark-cli minutes +download --minute-token <minute_token>
```

### Scenario 2: You know the meeting_id and want the full meeting notes (including AI artifacts)

```bash
# Step 1: query the recording by meeting_id to get the minute_token
lark-cli vc +recording --meeting-ids xxx

# Step 2: fetch the full meeting notes with the minute_token from the previous step
lark-cli vc +notes --minute-tokens <minute_token>
```

### Scenario 3: Search for the meeting first, then get the recording and download it

```bash
# Step 1: search past meetings to get meeting_ids
lark-cli vc +search --query "weekly meeting" --start yesterday

# Step 2: query recordings with the meeting_ids from the previous step to get minute_tokens
lark-cli vc +recording --meeting-ids <ids>

# Step 3: download the Minutes file with one of the minute_tokens
lark-cli minutes +download --minute-token <token>
```

### Scenario 4: Get the recording from a calendar event

```bash
# Step 1: query the recording by calendar event_id to get the minute_token
lark-cli vc +recording --calendar-event-ids <event_id>

# Step 2: download the Minutes file with the minute_token from the previous step
lark-cli minutes +download --minute-token <minute_token>
```

## Common errors and fixes

| Error symptom | Root cause | Solution |
|---------|---------|---------|
| `exactly one of ... is required` | No parameter was passed, or several were passed at once | Specify only one input method |
| `no recording available` | The meeting has no recording, or the recording is not finished | Confirm that the meeting has ended and recording was turned on |
| `121005 no permission` | No permission to view the recording of this meeting | Confirm that you are a participant of the meeting or have recording permission |
| `124002 recording generating` | The recording file is still being generated | Retry after the recording is complete |
| `missing required scope(s)` | Insufficient permissions | Run `auth login --scope` as prompted |

## Tips

- Use `--format json` output by default. Agent is better at parsing JSON data.
- When checking parameters and request structure, prefer `--dry-run`.
- `minute_token` is parsed from the last segment of the recording URL (`https://meetings.feishu.cn/minutes/{minute_token}`).
- Once you have the `minute_token`, you can pass it directly to `minutes +download` or `vc +notes --minute-tokens`.

## See also

- [lark-vc](../SKILL.md) — all video meeting commands
- [lark-vc-search](lark-vc-search.md) — search past meetings (to get meeting_id)
- [lark-vc-notes](lark-vc-notes.md) — get meeting notes
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters
