---
name: lark-shared
version: 1.0.0
description:
  'Lark CLI shared foundation: app configuration initialization, authentication login (auth login), identity switching (--as user/bot), permission and
  scope management, Permission denied error handling, security rules. Triggered when the user needs first-time setup (`lark-cli config
  init`), needs login authorization (`lark-cli auth login`), runs into insufficient permissions, switches user/bot identity, configures
  scope, or uses lark-cli for the first time.'
---

# lark-cli shared rules

This skill guides you on how to operate Lark resources with lark-cli, and what to watch out for.

> **mavis adaptation notes (important)**:
>
> - **Binding the Lark bot (first use, new machine)**: with the following command,
>   `mavis im channel bind <agent> --platform feishu --app-id <appId> --app-secret <appSecret>`
>   write it to the local-runtime native Feishu channel store (see the entry point `lark-tools/SKILL.md`).
> - **First-time user identity authorization (get the full recommended scope set in one go)**: when user identity is needed, the agent runs
>   `lark-cli auth login --recommend`, and the UI/chat shows the user only the authorization URL to click.
> - **Missing scope detected at runtime**: follow the canonical template in §[Agent-initiated authentication](#agent-initiated-authentication)
>   (get the URL with `--no-wait --json` → wait for the user with `--device-code` in the background). **Do not** curl
>   the runtime, and do not use `--domain` again. Only highly sensitive scopes outside the recommended scope set take this path.
> - The rest of this file (identity selection principles, scope concepts, update check, security rules) applies as is, with no special adaptation needed.

## Configuration initialization

In mavis, **binding a bot for the first time** goes through local-runtime channel bind (see
`lark-tools/SKILL.md` for details). Use `lark-cli config init` only when the official CLI
store has not been initialized yet and you need to run `lark-cli` directly in a terminal.

> This step is needed only when local-runtime has no Feishu bot bound; skip it if an appId already exists.

## Authentication

### Identity types

There are two identity types, switched with `--as`:

| Identity          | Flag        | How to obtain                                                  | When to use                             |
| ------------- | ----------- | --------------------------------------------------------- | ------------------------------------ |
| user (user identity) | `--as user` | `lark-cli auth login --recommend` (first time) + incremental `--scope` | Accessing resources owned by the user (calendar, Drive, etc.) |
| bot (app identity)  | `--as bot`  | Automatic, only appId + appSecret needed                              | App-level operations, accessing resources owned by the bot         |

### Identity selection principles

`[identity: bot/user]` in the output indicates the current identity. bot and user behave very differently, so confirm the identity fits the goal:

- **A bot cannot see user resources**: it cannot access personal resources such as the calendar of the user, Drive documents or mailbox. For example, with `--as bot`,
  querying events returns the (empty) calendar of the bot itself
- **A bot cannot act on behalf of the user**: messages are sent in the name of the app, and documents it creates belong to the bot
- **Bot permissions**: only the scope needs to be enabled in the Lark developer console; no `auth login` is needed
- **User permissions**: scope enabled in the console + user authorization through `auth login`; both layers must be satisfied

### Handling insufficient permissions

When a permission-related error occurs, **apply a different solution depending on the current identity type**.

The error response contains key information:

- `permission_violations`: list of missing scopes (1 of N)
- `console_url`: link to the permission settings in the Lark developer console
- `hint`: suggested fix command

#### Bot identity (`--as bot`)

Give the user the `console_url` from the error and guide them to enable the scope in the console. Running `auth login` for a bot is **forbidden**.

#### User identity (`--as user`)

```bash
# First authorization (recommended / default action): get in one go the full recommended scope set that Lark approves automatically
lark-cli auth login --recommend

# Incremental authorization: use only when an error says a highly sensitive scope outside the recommended range is missing
lark-cli auth login --scope "<missing_scope>"
```

**Rules**:

- The first time, or when basic capabilities are missing, **use `--recommend` by default**. It passes in one go, Lark approves it automatically, and it covers 80%+ of everyday domains.
- Only when a runtime error clearly reports a missing scope **outside the recommended range** (highly sensitive scopes such as
  `contact:user:search`, `search:message`, `im:message.group_msg:get_as_user`)
  `--scope` incremental authorization should be used.
- **Do not use `--domain` anymore**. Requesting by domain pops up an authorization prompt every time the user uses a new module, which is a poor experience. `--recommend`
  already covers the commonly used scopes of each domain.
- Scopes from multiple logins accumulate (incremental authorization), so adding `--scope` on top of `--recommend` is safe.
- In mavis, local-runtime handles bot binding; user OAuth is still completed with `lark-cli auth login --recommend` or the incremental
  `--scope`.

#### Agent-initiated authentication

> **Hard rule**: `lark-cli auth login`
> Pasting the whole command to the user and having them run it is forbidden. You have bash, so you run the command; the user only clicks the consent button in the browser.

`lark-cli` has a non-interactive mode designed for AI agents: `--no-wait --json` immediately returns `verification_url` +
`device_code` (non-blocking), then run `--device-code` in the background to wait for the user to finish. Canonical flow:

```bash
# 1) Start the device flow and get verification_url immediately (non-blocking, valid for 10 minutes)
#    Use --recommend if basic scopes are missing; use --scope "<name>" for a missing highly sensitive scope outside the recommended set
RESP=$(lark-cli auth login --no-wait --json --scope "search:message")
URL=$(echo "$RESP"  | jq -r .verification_url)
CODE=$(echo "$RESP" | jq -r .device_code)

# 2) Send the URL to the user to approve (user_code can be included too for easy verification)
echo "Click the authorization link: $URL"

# 3) Run device-code in the background to wait for the user to finish; the token is saved to the global lark-cli store automatically
nohup lark-cli auth login --device-code "$CODE" --json \
  > /tmp/lark-auth-$$.log 2>&1 &
disown
```

❌ Bad example: pasting the `lark-cli auth login --scope "..."` command to the user and asking them to run it and paste the output back.

After authorization completes, the token is written automatically to the global lark-cli store (`~/.lark-cli/` +
`~/Library/Application Support/lark-cli/*.enc`), and the terminal lark-cli reuses it directly afterwards.

## Update check

After a lark-cli command runs, if a new version is detected, the JSON output contains a `_notice.update` field (including
`message`, `command`, etc.).

**When you see `_notice.update` in the output, after completing the current request from the user, proactively offer to update**:

1. Tell the user the current and latest version numbers
2. Offer to run the update (the CLI and Skills must be updated together):
   ```bash
   npm update -g @larksuite/cli && npx skills add larksuite/cli -g -y
   ```
3. After the update, remind the user to **exit and reopen the AI Agent** to load the latest Skills

**Rule**: do not silently ignore the update notice. Even if the current task is unrelated to updates, mention it after completing the request from the user.

## Security rules

- **Never print secrets** (appSecret, accessToken) in plaintext to the terminal.
- **You must confirm the intent of the user before write/delete operations**.
- Preview dangerous requests with `--dry-run`.
