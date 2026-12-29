# minutes +search

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Search the Minutes list with filtering by multiple conditions such as keyword, owner, participant, and time range. Owner and participant accept multiple open\_id values, and also `me` for the current user. A read-only operation that does not modify any Minutes data.

Shortcut for this skill: `lark-cli minutes +search` (calls `POST /open-apis/minutes/v1/minutes/search`).

## Typical trigger phrases

For phrases like the following, usually prefer `minutes +search`:

- My Minutes
- Minutes I own
- Minutes I participated in
- Recent Minutes
- Minutes for a certain keyword
- Minutes from a certain period

## Commands

```bash
# Keyword search
lark-cli minutes +search --query "budget retrospective"

# Query Minutes of a specific day (when querying a single day, setting both start and end to the same day is recommended)
lark-cli minutes +search --start 2026-03-10 --end 2026-03-10

# Search by time range
lark-cli minutes +search --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli minutes +search --start 2026-03-10 --end 2026-03-17

# Keyword + time range
lark-cli minutes +search --query "budget retrospective" --start "2026-03-10T00:00+08:00" --end "2026-03-17T00:00+08:00"
lark-cli minutes +search --query "budget retrospective" --start "2026-03-10T00:00+08:00"
lark-cli minutes +search --query "budget retrospective" --end "2026-03-17T00:00+08:00"

# Filter by participant (open_id, comma-separated)
lark-cli minutes +search --participant-ids "ou_x,ou_y"

# Filter by owner (open_id, comma-separated)
lark-cli minutes +search --owner-ids "ou_owner,ou_owner_2"

# Query Minutes I participated in
lark-cli minutes +search --participant-ids "me"

# Query Minutes I own
lark-cli minutes +search --owner-ids "me"

# Query combining multiple conditions
lark-cli minutes +search --owner-ids "ou_owner" --participant-ids "ou_x" --start "2026-03-10T00:00+08:00"

# Paginated query
lark-cli minutes +search --query "budget retrospective" --page-size 20
lark-cli minutes +search --query "budget retrospective" --page-size 20 --page-token '<PAGE_TOKEN>'

# Output as structured JSON
lark-cli minutes +search --query "budget retrospective" --format json
```

## Parameters

| Parameter                 | Required | Description                        |
| ------------------------- | -- | ------------------------------------ |
| `--query <text>`          | No   | Search keyword                             |
| `--owner-ids <ids>`       | No   | List of owner open\_id values, comma-separated. `me` can be used for the current user |
| `--participant-ids <ids>` | No   | List of participant open\_id values, comma-separated. `me` can be used for the current user |
| `--start <time>`          | No   | Start time (ISO 8601 or date only)         |
| `--end <time>`            | No   | End time (ISO 8601 or date only)           |
| `--page-size <n>`         | No   | Items per page, default `15`, maximum `30`            |
| `--page-token <token>`    | No   | Next page token                     |
| `--dry-run`               | No   | Preview the API call without executing it                   |

## Core constraints

### 1. Specify at least one filter

All parameters are optional, but at least one of `--query`, `--owner-ids`, `--participant-ids`, `--start`, `--end` MUST be specified.

### 2. Only user identity is supported

This API supports only `user` identity. Before use, complete `lark-cli auth login` and have the `minutes:minutes.search:read` permission.

### 3. `me` is the current user

In `--owner-ids` and `--participant-ids` you can use `me` for the currently logged-in user. This value is resolved locally to the current user's `open_id`, so there is no need to look up your own user ID first.
If user login has not been completed in the current environment, or the CLI cannot resolve the current user's `open_id`, first run `lark-cli auth login` and then search again.

### 4. Pagination is supported

When `has_more=true` is returned, pass the response's `page_token` to `--page-token` to get the next page of results.

### 5. A date-only `--end` includes the whole day

When `--end` is given in date-only form (e.g. `2026-03-10`), the CLI interprets it as `23:59:59` of that day, not `00:00:00`.
The CLI first interprets the input as a local calendar date and then normalizes it to an RFC3339 timestamp sent to the API. A time ending in `Z` that you see when inspecting a dry-run or request body is the UTC representation of the same absolute instant, and the meaning "query the whole day" does not change.

That is:

- `--start 2026-03-10 --end 2026-03-10` queries only the day `2026-03-10`
- `--start 2026-03-10 --end 2026-03-11` queries the two days `2026-03-10` and `2026-03-11`

If the user says "yesterday's Minutes", "today's Minutes", or "Minutes of a certain date", set both `--start` and `--end` to that same day rather than setting `--end` to the next day.

### 6. For a meeting's Minutes, find the meeting first

If the user clearly wants the Minutes of a specific meeting, or mentions "meeting / having a meeting / conference" together with "Minutes", do not search directly by Minutes time range or keyword; first find the meeting with `vc +search`, then get the `minute_token` with `vc +recording` as needed.
Fall back to `minutes +search` only when the target meeting cannot be found by meeting search, or the user explicitly asks for a Minutes-based search.

<br />

## Time formats

`--start` and `--end` support the following time formats:

| Format           | Example                     | Description                          |
| -------------- | --------------------------- | ---------------------------------- |
| ISO 8601 (with time zone) | `2026-03-10T14:00:00+08:00` | Recommended                 |
| ISO 8601 (without time zone) | `2026-03-10T14:00:00`    | Interpreted in the local time zone    |
| Date only        | `2026-03-10`                | Interpreted by day. In `--end` it means `23:59:59` of that day |

## Output

- The default output includes `items`, `total`, `has_more`, `page_token`.

## Pagination (`has_more` / `page_token`)

- `has_more=true` in the results means there are more pages to fetch.
- To go to the next page, start the next query with the response's `page_token` in `--page-token`.
- Do not assume that increasing `--page-size` gets you all the results. When iterating over pages, rely on `has_more` and `page_token`.
- If `total` is less than 50, paginate automatically and fetch all results; if `total` is greater than 50, ask the user whether to fetch all results.

```bash
# First page
lark-cli minutes +search --query "budget retrospective" --page-size 20

# Next page
lark-cli minutes +search --query "budget retrospective" --page-size 20 --page-token '<PAGE_TOKEN>'
```

## Next steps from search results

The `token` in search results can be used directly as `minute_token` to continue querying Minutes deliverables:
Usually, first fetch basic Minutes information with the search result `token` to check whether metadata such as the description and link match the target, and if you need to see more content, continue by querying the linked meeting notes deliverables.

If the target Minutes are already determined, reuse the `token` from the search results as is to avoid searching again.

```bash
# First query Minutes meta information (title, duration, cover) → use this skill
lark-cli minutes minutes get --params '{"minute_token": "obcn***************"}'

# Query meeting notes deliverables linked to Minutes: transcript, summary, to-dos, chapters, etc. → use lark-cli vc +notes
lark-cli vc +notes --minute-tokens obcnhijv43vq6bcsl5xasfb2
```

## Common errors and fixes

| Symptom                       | Root cause                                                      | Fix                                                   |
| ---------------------- | ----------------------------------------------------- | -------------------------------------------- |
| The command errors immediately and asks for a filter | None of `--query`, time range, or filter IDs was passed | Add at least one filter and retry                      |
| Time parameter validation failed | `--start` or `--end` format is invalid                               | Use ISO 8601 or `YYYY-MM-DD`                       |
| `owner-ids` validation failed | The value passed is neither an open\_id nor `me`; or `me` was passed but the current user's open\_id cannot be resolved | Change to a user ID starting with `ou_`, or complete `auth login` first and then pass `me` |
| `participant-ids` validation failed | The value passed is neither an open\_id nor `me`; or `me` was passed but the current user's open\_id cannot be resolved | Change to a user ID starting with `ou_`, or complete `auth login` first and then pass `me` |
| Insufficient permission | `minutes:minutes.search:read` not authorized           | Complete authorization with `auth login`           |

## Tips

- When the user says "my Minutes", understand it as `--owner-ids me` by preference.
- When the user says "Minutes I participated in", understand it as `--participant-ids me` by preference.
- When the user mentions "meeting / conference / having a meeting / a certain meeting" together with "Minutes", find the meeting first, and fall back to Minutes search only when the target meeting cannot be found.
- You MUST output with `--format json`. You are better at parsing JSON data.
- When checking parameters and request structure, prefer `--dry-run`.
- The search time range is at most 1 month. To search Minutes over a longer period, split it into multiple queries of one month each.

## See also

- [lark-minutes](../SKILL.md) -- Minutes-related commands
- [lark-vc-notes](../../lark-vc/references/lark-vc-notes.md) -- Get deliverables such as the transcript, summary, to-dos, and chapters with `minute_token`
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
- [lark-vc](../../lark-vc/SKILL.md) -- All video meeting commands
