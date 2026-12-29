
# mail +watch

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Monitor new mail events in real time (`mail.user_mailbox.event.message_received_v1`).

**Permission requirements:** the app needs the `mail:event` and `mail:user_mailbox.message:readonly` permissions and the field permissions `mail:user_mailbox.message.address:read`, `mail:user_mailbox.message.subject:read`, `mail:user_mailbox.message.body:read`, and the bot must subscribe to the event `mail.user_mailbox.event.message_received_v1`. On-demand permissions (you are prompted to request them if missing): filtering custom folders with `--folders` / `--folder-ids` requires `mail:user_mailbox.folder:read`; filtering custom labels with `--labels` / `--label-ids` requires `mail:user_mailbox.message:modify`.

## Commands

```bash
# Default: print message metadata as a table
lark-cli mail +watch

# Print message data only (suited to jq)
lark-cli mail +watch --msg-format metadata --format data

# Print brief metadata (message_id / thread_id / folder_id / label_ids / internal_date / message_state)
lark-cli mail +watch --msg-format minimal --format data

# Print the full plain text
lark-cli mail +watch --msg-format plain_text_full --format data

# Print the full message (including body-related fields)
lark-cli mail +watch --msg-format full --format data

# Print the raw event body
lark-cli mail +watch --msg-format event --format data

# Monitor a specified mailbox
lark-cli mail +watch --mailbox alice@company.com

# Filter by folder/label (client-side filtering; names or IDs supported)
lark-cli mail +watch --folders '["Inbox projects"]' --label-ids '["FLAGGED"]'

# Write to files
lark-cli mail +watch --msg-format metadata --output-dir ./mail-events

# View the output field descriptions for each --msg-format (run before parsing)
lark-cli mail +watch --print-output-schema
```

## Parameters

| Parameter | Default | Description |
|------|------|------|
| `--mailbox <id>` | `me` | Mailbox to subscribe to |
| `--msg-format <mode>` | `metadata` | Output mode: `metadata` / `minimal` / `plain_text_full` / `full` / `event` |
| `--format <mode>` | `table` | Output style: `table` / `json` / `data` |
| `--folder-ids <json-array>` | — | Folder ID filter, e.g. `["INBOX","SENT"]` |
| `--folders <json-array>` | — | Folder name filter (union with `--folder-ids`) |
| `--label-ids <json-array>` | — | Label ID filter, e.g. `["FLAGGED","IMPORTANT"]` |
| `--labels <json-array>` | — | Label name filter (union with `--label-ids`) |

> **Filter logic:** `--folder-ids`/`--folders` and `--label-ids`/`--labels` are combined with **AND**: a mail is output only if it matches the specified folder and label **at the same time**. Within parameters of the same kind the relation is **OR** (matching any one is enough). Newly received mail usually has only system labels (`UNREAD`, `IMPORTANT`, etc.), and custom labels are not attached automatically.
| `--output-dir <dir>` | — | Write each event to a separate JSON file |
| `--print-output-schema` | — | Print the output field descriptions for each `--msg-format` (run this command first, before parsing output) |
| `--dry-run` | — | Only preview the subscription request; do not actually connect |

## --msg-format output structure (--format json)

Each event is output as one NDJSON line.

**`metadata`** (default; suited to triage/notifications)
```json
{"ok":true,"data":{"message":{"message_id":"...","thread_id":"...","subject":"...","head_from":{"name":"Alice","mail_address":"alice@example.com"},"to":[{"name":"Bob","mail_address":"bob@example.com"}],"folder_id":"INBOX","label_ids":["IMPORTANT"],"internal_date":"1742800000000","message_state":1,"body_preview":"Please find attached..."}}}
```

**`minimal`** (ID and state only; suited to tracking read/folder changes)
```json
{"ok":true,"data":{"message":{"message_id":"...","thread_id":"...","folder_id":"INBOX","label_ids":["IMPORTANT"],"internal_date":"1742800000000","message_state":1}}}
```

**`plain_text_full`** (all metadata fields + the full plain text body)
```json
{"ok":true,"data":{"message":{"message_id":"...","subject":"...","head_from":{...},"folder_id":"INBOX","label_ids":[...],"body_preview":"...","body_plain_text":"<base64url>"}}}
```

**`event`** (raw WebSocket event; sends no API request; suited to debugging)
```json
{"ok":true,"data":{"header":{"event_id":"abc123","event_type":"mail.user_mailbox.event.message_received_v1","create_time":"1742800000000"},"event":{"message_id":"...","mail_address":"user@example.com"}}}
```

**`full`** (all fields, including HTML body and attachments)
```json
{"ok":true,"data":{"message":{"message_id":"...","subject":"...","head_from":{...},"body_preview":"...","body_plain_text":"<base64url>","body_html":"<base64url>","attachments":[{"name":"report.pdf","size":102400}]}}}
```

## See also

- [lark-mail](../SKILL.md) — Mail domain overview
- [lark-mail-triage](lark-mail-triage.md) — Mail summary list
- [lark-event-subscribe](../../lark-event/references/lark-event-subscribe.md) — Generic event subscription
