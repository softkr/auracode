# calendar +rsvp

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Respond to a specified event, updating the current user's RSVP status (accept, decline, or tentative).

Required scopes: ["calendar:calendar.event:reply"]

## Commands

```bash
# Accept an event (using the primary calendar)
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status accept

# Decline an event
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status decline

# Respond tentative to an event
lark-cli calendar +rsvp --event-id evt_xxx --rsvp-status tentative

# Specify an event on another calendar
lark-cli calendar +rsvp --calendar-id cal_xxx --event-id evt_xxx --rsvp-status accept
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--event-id <id>` | **Yes** | Event ID |
| `--rsvp-status <status>` | **Yes** | Response status. Allowed values: `accept` (accept), `decline` (decline), `tentative` (tentative) |
| `--calendar-id <id>` | No | Calendar ID (the primary calendar is used if omitted) |
| `--dry-run` | No | Preview the API call without executing |

## Tips

- You can respond only to events you have been invited to.
- Before calling, you usually need to get the specific `event-id` with a command such as `+agenda`.

## See also

- [lark-calendar](../SKILL.md) -- all calendar commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
