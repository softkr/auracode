
# vc +search

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Search records of past meetings that have ended, with filtering by multiple conditions such as keyword, time range, organizer, participants and meeting room. Read-only operation; it does not modify any meeting data.

Shortcut for this skill: `lark-cli vc +search` (calls `POST /open-apis/vc/v1/meetings/search`).

## Typical trigger phrases

For phrases like the following, you should usually use `vc +search` first:

- Meetings held today
- What meetings did we have today
- Which meetings did I attend recently
- Meetings I had this week
- Ended meetings
- Past meeting records

## Commands

```bash
# Keyword search
lark-cli vc +search --query "weekly meeting"

# Query meetings held on a particular day (for a single-day query, start and end must be the same day)
lark-cli vc +search --start 2026-03-10 --end 2026-03-10

# Search by time range
lark-cli vc +search --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli vc +search --start 2026-03-10 --end 2026-03-17

# Keyword + time range
lark-cli vc +search --query "weekly meeting" --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli vc +search --query "weekly meeting" --start "2026-03-10T00:00+08:00"
lark-cli vc +search --query "weekly meeting" --end "2026-03-17T00:00+08:00"

# Filter by organizer (open_id, comma-separated)
lark-cli vc +search --organizer-ids "ou_a,ou_b"

# Filter by participant (open_id, comma-separated)
lark-cli vc +search --participant-ids "ou_x,ou_y"

# Filter by meeting room
lark-cli vc +search --room-ids "123,456"

# Query combining multiple conditions
lark-cli vc +search --organizer-ids "ou_a" --room-ids "123" --start "2026-03-10T00:00+08:00"

# Paginated query
lark-cli vc +search --query "weekly meeting" --page-size 15
lark-cli vc +search --query "weekly meeting" --page-token "next_page_token"

# Output as a table/readable format
lark-cli vc +search --query "weekly meeting" --format json
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--query <text>` | No | Search keyword |
| `--start <time>` | No | Start time (ISO 8601 or date only) |
| `--end <time>` | No | End time (ISO 8601 or date only) |
| `--organizer-ids <ids>` | No | List of organizer open_ids, comma-separated |
| `--participant-ids <ids>` | No | List of participant open_ids, comma-separated |
| `--room-ids <ids>` | No | List of meeting room IDs, comma-separated |
| `--page-size <n>` | No | Items per page, default `15`, maximum `30` |
| `--page-token <token>` | No | Page marker used to fetch the next page |
| `--dry-run` | No | Preview the API call without executing |

## Core constraints

### 1. Specify at least one filter

All parameters are optional, but at least one filter condition among `--query`, `--start`, `--end`, `--organizer-ids`, `--participant-ids` or `--room-ids` must be specified.

### 2. Searches past meetings only

`vc +search` can search only records of past meetings that have ended; it is not for querying future schedules. Query future meeting schedules with [lark-calendar](../../lark-calendar/SKILL.md).

### 3. Only the user identity is supported

This API supports only the `user` identity. Before use, complete `lark-cli auth login` and have the `vc:meeting.search:read` permission.

### 4. Pagination is supported

When `has_more=true` is returned, pass the response's `page_token` to `--page-token` to get the next page of results.

### 5. A date-only `--end` includes the whole day

When `--end` is given in date-only form (e.g. `2026-03-10`), the CLI interprets it as `23:59:59` of that day, not `00:00:00`.

That is:

- `--start 2026-03-10 --end 2026-03-10` queries only the day `2026-03-10`
- `--start 2026-03-10 --end 2026-03-11` queries the two days `2026-03-10` and `2026-03-11`

If the user says "meetings held yesterday", "meetings held today" or "meetings held on a particular day", set both `--start` and `--end` to the same day; do not set `--end` to the next day.

## Time formats

`--start` and `--end` support the following time formats:

| Format | Example | Description |
|------|------|------|
| ISO 8601 (with time zone) | `2026-03-10T14:00:00+08:00` | Recommended |
| ISO 8601 (without time zone) | `2026-03-10T14:00:00` | Parsed in the local time zone |
| Date only | `2026-03-10` | Parsed at day granularity. When used for `--end`, it means `23:59:59` of that day |

## Output

- The default output is JSON and includes `items`, `total`, `has_more` and `page_token`.

## Pagination (`has_more` / `page_token`)

- `has_more=true` in the results means there are more pages to fetch.
- To go to the next page, start the next query with the response's `page_token` in `--page-token`.
- Do not assume that increasing `--page-size` gets you all the results. When iterating over pages, rely on `has_more` and `page_token`.
- If `total` is less than 50, paginate automatically and fetch all results; if `total` is greater than 50, ask the user whether to fetch all results.

```bash
# First page
lark-cli vc +search --query "weekly meeting" --page-size 15

# Next page
lark-cli vc +search --query "weekly meeting" --page-size 15 --page-token "<PAGE_TOKEN>"
```

## Next steps from search results

The `meeting_id` in the search results can be used directly to go on to query meeting notes:

```bash
# Get meeting notes by meeting_id
lark-cli vc +notes --meeting-ids <MEETING_ID>
```

## Common errors and fixes

| Error symptom | Root cause | Solution |
|---------|---------|---------|
| The command errors immediately and asks for a filter condition | None of `--query`, a time range or a filter ID was passed | Add at least one filter condition and retry |
| Time parameter validation failed | Invalid `--start` or `--end` format | Use ISO 8601 or `YYYY-MM-DD` |
| Future meetings are not found | `vc +search` queries only past meetings | Query future schedules with [lark-calendar](../../lark-calendar/SKILL.md) |
| Insufficient permissions | `vc:meeting.search:read` not authorized | Complete authorization with `auth login` |

## Tips
- You MUST output with `--format json`. You are better at parsing JSON data.
- When checking parameters and request structure, prefer `--dry-run`.
- The maximum search time range is 1 month. To search meetings over a longer range, split it into multiple queries of one month each.
- Do not use relative time literals such as `yesterday` or `today`; convert them to an explicit date first, for example `2026-03-10`.

## See also

- [lark-vc](../SKILL.md) -- all video meeting commands
- [lark-vc-notes](lark-vc-notes.md) -- get meeting notes
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
