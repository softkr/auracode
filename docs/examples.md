# Examples

Try the [Pocket Pet walkthrough](../examples/pocket-pet) for a visual example with two real requests: add a focus timer, then change pause to a long press. It includes a starter, finished implementation, and tests. No hardware is required.


Build the project using the [installation guide](installation.md). The commands below use the `aura` command that it installs. For interactive tasks, open the target project directory first.

## 1. Edit code and run tests

`examples/clamp` is an intentionally broken exercise with one function and three Node.js tests, so running it as written needs Node.js. It needs no additional dependencies. Copy the directory to a temporary location, open that copy, and start:

```bash
aura
```

Enter:

> Read clamp.mjs and clamp.test.mjs. Run node --test to reproduce the failure, fix clamp without changing the tests, then run the tests again.

Two tests fail at first. After the bounds are corrected, all three pass. Use `Ctrl+O` to inspect tool details. Choose permissions appropriate for your project.

Resume the most recent session in the current directory:

```bash
aura --continue
```

## 2. Choose your own model

Use `/model` in the interactive TUI to select a model or choose **+ Add 3rd-party provider…**; `/provider` manages saved connections. The known-provider picker labels Z.AI and Zhipu plans separately as **Coding Plan** and **API**. The regional default order puts Coding Plan first; remotely configured pinning can override that order. Choose the plan matching your key. On the model screen, review the Base URL or press **Ctrl+E** to edit it before testing. If the test fails, changes are not saved; the model and key draft remain available for editing and retry. Changing the URL requires another explicit test/save action and never triggers an automatic endpoint fallback.

Preset IDs come from models.dev and do not select entries in the bundled inference registry. Onboarding saves the chosen URL under `custom_provider`; subsequent requests use that saved URL.

In **Custom provider**, enter the name, Base URL, protocol, and API key first. Then choose **Import models from /models** to fetch the list using that key. Search and select a model to test; a successful test saves all imported models and selects the chosen one. Importing alone does not save configuration. If discovery fails or returns no models, retry, press **Esc** to edit the key, or choose **Enter a model ID manually**. Saved connections also support **refresh models** in `/provider`.

Before adding a custom provider, set a key in your current shell rather than putting it in command arguments or source:

```bash
# POSIX shell: read the key interactively without echoing it.
read -s AURA_PROVIDER_API_KEY
export AURA_PROVIDER_API_KEY
```

In PowerShell, use a process environment variable and treat the input as sensitive:

```powershell
$secureKey = Read-Host 'API Key' -AsSecureString
$env:AURA_PROVIDER_API_KEY = [System.Net.NetworkCredential]::new('', $secureKey).Password
```

Add, inspect, and test the provider:

```bash
aura provider add --name my-provider --base-url https://example.com/v1 \
  --api-format openai-completions --model my-model \
  --api-key-env AURA_PROVIDER_API_KEY --use
aura provider list
aura provider test <provider-id> --model <model-id>
aura exec "Explain this project's test entry points" --model <provider-id>/<model-id>
```

Replace the example URL, model name, and IDs with your configuration and the IDs returned by the list command. `--use` tests the first listed model, then saves the provider and selects that model as the default. A failed connection test exits nonzero without saving or changing the default; correct the URL, key, or first model ID and retry. Omit `--use` to save without a connection test or default-model change. `exec --model` overrides only the current run. Backslash line continuations are for POSIX shells; use a single line in PowerShell.

For a provider in the [models.dev](https://models.dev) catalog, the URL and the key are enough:

```bash
aura provider add --name Claude --base-url https://api.anthropic.com \
  --api-key-env AURA_PROVIDER_API_KEY --use
```

Without `--model`, the provider follows the catalog bundled with Aura Code, which changes when you update Aura Code. `/model` lists the newest model of each family; older models are not included, so a session or setting that names one needs a new choice in `/model`, or the old model added with `--model`. The API format, token limits, and capabilities come from the catalog too. Known providers added from `/model` work the same way. Existing connections keep their saved list: to switch one over, delete its `models:` block under `custom_provider` in `config.yaml`. To pin a list instead, pass `--model` or edit the models in `/provider`. A URL that is not in the catalog needs `--model`.

For a local server, configure its actual token limits explicitly:

```bash
aura provider add --name local-models --base-url http://localhost:8080/v1 \
  --api-format openai-completions --model local-model --model another-model \
  --api-key-env AURA_PROVIDER_API_KEY \
  --context-limit 32768 --output-limit 4096 --use
aura provider list --json
```

`--context-limit` and `--output-limit` each accept a positive safe integer (at most `9007199254740991`). Either flag can be used independently. The same limits apply to every repeated `--model`; only the first model is tested and selected by `--use`. The JSON list shows the configured values as `contextLimit` and `maxOutputTokens`. Without these flags, the existing defaults remain unchanged (unknown custom models currently fall back to 200,000 context tokens and 16,384 output tokens). Model discovery does not infer your local server's context size.

`--api-key-env` reads the current environment variable value and stores that value in the active profile's `config.yaml`; it does not save an environment-variable reference. The file still contains plaintext credentials. On POSIX systems, config writes and temporary copies use `0600`. When loading existing files, Aura Code removes group/other access while preserving the owner's permissions; already-private files such as `0400` or `0600` do not require a permission change. Loading fails if an unsafe main config cannot be restricted. Older migration backups are also checked, but inspection or repair failures produce a warning identifying the directory or backup that needs manual attention rather than preventing the main config from loading. Windows file modes do not provide equivalent ACL protection; restrict access to the profile directory using Windows permissions.

### Third-party relays and custom auth headers

Providers created by `aura provider add` are stored under `custom_provider` in the active profile's `config.yaml`.

Google-compatible endpoints use Pi's native Google adapter. Add the model manually with a base URL ending at the API version (not `/models`):

```bash
aura provider add --name "OpenCode Go Gemini" \
  --base-url https://opencode.ai/inference/go/v1 \
  --api-format google-generative-ai --model gemini-4-argon-contributor \
  --api-key-env OPENCODE_API_KEY --use
```

Google requests use `x-goog-api-key`. Model requests, tool calls and thinking parameters are handled by Pi.

Authentication follows the API format: `openai-completions` and `openai-responses` send `Authorization: Bearer <key>`, and `anthropic-messages` sends the key as `x-api-key`. A relay that expects Bearer authentication on an OpenAI-compatible endpoint therefore needs no extra configuration. If a relay only exposes an Anthropic-compatible endpoint (`/v1/messages`) and requires Bearer authentication, add explicit headers to the provider entry in `config.yaml`:

```yaml
custom_provider:
  my-relay:
    options:
      apiKey: sk-relay-key
      baseURL: https://relay.example.com
      headers:
        Authorization: Bearer sk-relay-key
    models:
      my-model: {}
```

`api` can be omitted and defaults to `anthropic-messages`. Configured headers are sent on both connection tests and conversation requests, and they are part of the connection-test fingerprint, so editing them retires a cached test verdict. The default `x-api-key` header is still sent alongside; the relay must tolerate rather than reject it. Header values are stored in plaintext like `apiKey` and are reported by name only in provider views. After editing the file, verify with `aura provider list` and `aura provider test <provider-id>`.

### Prompt-cache session affinity

A relay that routes prompt-cache hits per session needs to recognize which session a request belongs to. Aura Code never derives that from the Anthropic `metadata.user_id` field: `metadata` is forwarded only when a caller sets it explicitly, because it is an abuse-detection and attribution field rather than a cache key. The supported mechanism is the `sendSessionAffinityHeaders` compatibility override, declared per model under `compat`:

```yaml
custom_provider:
  my-relay:
    options:
      apiKey: sk-relay-key
      baseURL: https://relay.example.com
    models:
      my-model:
        compat:
          sendSessionAffinityHeaders: true
```

With the override enabled, every request carries the current session id as `x-session-affinity`. An `openai-completions` provider additionally sends the same value as `session_id` and `x-client-request-id`. Key the relay's cache routing on those headers. Requests made with cache retention disabled send no session headers at all; leave the routing fallback in place rather than treating a missing header as a new session.

The override defaults to `false`, so a provider that ignores these headers is unaffected; it is enabled automatically only for endpoints known to require it, such as Fireworks and the Anthropic route of Cloudflare AI Gateway. `compat` accepts further per-model capability overrides, and each value is applied only when it has the declared type, so a quoted `"false"` is discarded rather than read as true. Restart Aura Code after editing configuration.

## 3. Search and image input

For a custom BYOK model, declare image input support explicitly when adding the
provider. Use this only if the selected provider endpoint and model accept images:

```bash
aura provider add --name my-vision-provider --base-url https://example.com/v1 \
  --api-format openai-completions --model my-vision-model \
  --api-key-env AURA_PROVIDER_API_KEY --support-image --use
```

`--support-image` applies to every repeated `--model` and saves
`capabilities.support_image: true`. Without it, adding an unknown custom model
does not infer image support from its name. `--use` and `provider test` check
connectivity with a text request; they do not verify vision support.

For an existing provider, close Aura Code and add the capability to the matching model
in the active profile's `config.yaml` (normally `~/.aura/config.yaml`; see
[Configuration and data](installation.md#configuration-and-data) for profiles and overrides).
Merge this fragment into the existing provider and keep its other settings:

```yaml
custom_provider:
  my-vision-provider:
    models:
      my-vision-model:
        capabilities:
          support_image: true
```

The existing `modalities: { input: [text, image], output: [text] }` model setting
also enables image input. Either declaration is sufficient. To make a model
text-only again, remove `image` from `modalities.input` and remove or set
`capabilities.support_image` to `false`. Generic `attachment: true` alone does not
declare image input support. Restart Aura Code after editing configuration and select
the configured model with `/provider`, or use `exec --model` for a single run.

Images stay in the conversation history, so a long session can carry more images
than a provider accepts in one request. Aura Code sends only the 20 most recent images
per request and replaces older ones with a short text note naming the original
file; the stored history keeps every image. If your provider allows fewer images
per request, set the limit on the model (Mistral's API is limited to 8
automatically):

```yaml
custom_provider:
  my-vision-provider:
    models:
      my-vision-model:
        capabilities:
          support_image: true
          max_images_per_request: 8
```

### Web search

The built-in `web_search` tool uses [Exa's hosted search service](https://github.com/exa-labs/exa-mcp-server) and needs no account. Each search sends the query to Exa.

Anonymous use has a low rate limit; a few searches in a row can reach it. For a higher limit, create a key in the [Exa dashboard](https://dashboard.exa.ai/api-keys) and set it before starting Aura Code:

```bash
export EXA_API_KEY=your-key
aura
```

Exa's service has no strict filter for dates or for news, video, and shopping results. Aura Code passes these options as a ranking preference, so check the dates of the results.

### Image input

Paste your own image into the TUI, or attach a file explicitly:

```bash
aura exec "Describe this UI screenshot's layout and suggest three improvements" \
  --file /absolute/path/to/your-screenshot.png
```

The image is sent as input to the selected model service. Use content suitable for sending and a model that supports images. This is an executable usage example, not a live-service acceptance result from this review.

See [capability coverage](tui-capabilities.md) for available and unavailable tools, and the [authenticated project MCP walkthrough](#5-connect-an-authenticated-project-mcp-server) below for your own remote server.

## 4. Manage plugins

Synchronous Hooks can show [TUI-only messages](hooks.md) with `systemMessage`, including notices after a normal Stop.

Open `/plugins` inside the TUI, or run `aura plugin` from a shell to open that panel.

The panel lists the plugins in your **local** plugin directory. Type to search and use the arrow keys to select a row.

| Action | Key | Scope |
| --- | --- | --- |
| Enable or disable an installed plugin | `Space` | Installed plugins |
| Remove an installed plugin | `Delete` or `Ctrl+D` | Installed plugins; clear the search first with `Esc`, then reselect the plugin |
| Refresh the list | `Ctrl+R` | All plugins |

With a nonempty search, `Delete` / `Ctrl+D` edit the search instead of removing a plugin. `Esc` clears the search, or closes the panel when the search is already empty. Removing a local plugin deletes its installed directory; keep a separate source copy if you need to restore it.

The same operations are available from the shell:

```bash
aura plugin --help
aura plugin list
aura plugin marketplace list
```

Replace `<name>` with a plugin name returned by `list`. The list and mutation commands support `--json`.

For a local plugin, run `aura plugin marketplace list` to find the active profile's local directory. Place a supported plugin package in a direct child directory there, with its manifest at the package's expected location, then refresh `/plugins`. Copy the individual plugin package, not an entire marketplace repository. Discovered local packages already count as installed:

```bash
aura plugin list --available
aura plugin disable <name>@local
aura plugin enable <name>@local
aura plugin remove <name>@local
```

`aura plugin add` accepts only a repository address. It does not accept a local path or `<name>@local`.

### Install a plugin from GitHub

Pass the HTTPS address of the repository, or of the plugin's directory inside it:

```bash
aura plugin add https://github.com/obra/superpowers
aura plugin add https://github.com/<owner>/<repository>/tree/main/plugins/<plugin>
```

The plugin is installed as `<name>@local` and enabled immediately. The output shows the installed commit and how many Skills, MCP servers, subagents, and Hooks the plugin contains. Hooks and local MCP servers run commands on your computer, so review the repository first.

- The address must contain one plugin. A repository that holds many plugins needs the path of a single plugin directory.
- A plugin needs at least one Skill, MCP server, or Hook. Plugins that contain only slash commands cannot be installed.
- To update a plugin, remove it and add it again.
- The `/plugins` panel does not accept an address; use the shell command.

## 5. Connect an authenticated project MCP server

Choose a service you trust and review what you will send before starting a task.
A project's servers stay off until you approve its `.mcp.json` with
`aura mcp trust`. After that, enabled servers connect automatically during tool
discovery or calls; connecting exposes the canonical workspace root through MCP `roots/list`, even
to a remote server. Tool calls send their arguments to that service, and calls to
an approved server's tools do not ask for permission by default. This optional configuration leaves built-in search unchanged.

Create `.mcp.json` in the workspace root you will launch Aura Code from:

```json
{
  "mcpServers": {
    "research": {
      "type": "http",
      "url": "https://mcp.example.com/mcp",
      "headers": {
        "Authorization": "Bearer ${RESEARCH_MCP_API_KEY}"
      }
    }
  }
}
```

Replace the placeholder URL with your service's exact MCP endpoint, including
its path. Keep the API key out of the file and URL: `${RESEARCH_MCP_API_KEY}` is
a literal environment-variable reference, expanded by the runtime. Set the
variable in the shell that will launch Aura Code, for example in Bash:

```bash
read -r -s -p 'Research MCP API key: ' RESEARCH_MCP_API_KEY
export RESEARCH_MCP_API_KEY
cd /absolute/path/to/your-project
aura mcp trust
aura
```

For PowerShell, use `Read-Host -AsSecureString` as in the [provider example](#2-choose-your-own-model), assigning the result to `$env:RESEARCH_MCP_API_KEY`.
Only the session's main workspace directory is checked for `.mcp.json`; Aura Code
does not search parent directories or `/add-dir` locations.

`aura mcp trust` prints the commands and addresses in the file and asks before it
records your approval. The approval covers that folder and that exact file text:
after any edit, and in every other checkout or worktree, run it again. It needs an
interactive terminal; for unattended runs, define the servers in your own
`mcp.json` in the data directory instead.

Inside the TUI, enter `/mcp` (or `/mcp research` to filter). The **Project ·
.mcp.json** section lists the server as `disabled` until you approve the file and
as `configured` before connection. Listing
configuration does not contact the server or prove authentication. Close the
panel with `Esc`, then ask Aura Code to use a tool offered by your selected service
with a small, non-sensitive input. Inspect the actual tool call and result with
`Ctrl+O`; a prose answer alone does not prove a tool ran. After successful
discovery or a call, `/mcp` shows `available`, which still does not establish that
a research task succeeded.

To troubleshoot or change the configuration:

- A missing `RESEARCH_MCP_API_KEY` produces `error`, names the missing variable,
  and prevents that server from connecting. Export it and restart Aura Code from
  that shell; `/mcp reload` cannot import environment changes from another shell.
- Set `"enabled": false` inside the `research` entry to stop using it. A valid
  disabled entry shows `disabled`; invalid fields or missing variables still
  show `error`.
- After editing `.mcp.json`, run `aura mcp trust` again, then close the panel and
  enter `/mcp reload` to reread and display the configuration. It is not a connection or authentication test.
  Discovery and calls also reread the file automatically; a changed configuration
  retires the old connection and is used on the next discovery or call.
- For a server that has already connected, exit Aura Code before editing and restart
  afterward. Local CLI validation found that reloading a changed HTTP entry after
  a successful call can stop the TUI with `This operation was aborted.`
- If connection fails, check the endpoint, key and service availability. An
  `error` does not by itself identify an authentication failure.

For transport options, environment defaults and configuration precedence, see
the [detailed project MCP reference (Chinese)](../packages/local-runtime-v2/docs/project-mcp.md).

## 6. Add more services

These MCP servers add features that are not built in. They are third-party projects: review them, and check their prices, before use. Python-based servers need [uv](https://docs.astral.sh/uv/).

| Need | Server | Requires |
| --- | --- | --- |
| Search without a key | [duckduckgo-mcp-server](https://github.com/nickclyde/duckduckgo-mcp-server) | Nothing |
| Notion, Linear, Sentry | `https://mcp.notion.com/mcp`, `https://mcp.linear.app/mcp`, `https://mcp.sentry.dev/mcp` | Browser sign-in |
| Website deployment | Netlify `https://netlify-mcp.netlify.app/mcp`, Vercel `https://mcp.vercel.com`, Cloudflare `https://bindings.mcp.cloudflare.com/mcp` | Browser sign-in |
| GitHub | `https://api.githubcopilot.com/mcp/` | Personal access token in an `Authorization` header |

Add the ones you need to `.mcp.json` in your project:

```json
{
  "mcpServers": {
    "duckduckgo": { "command": "uvx", "args": ["duckduckgo-mcp-server"] },
    "notion": { "type": "http", "url": "https://mcp.notion.com/mcp" }
  }
}
```

Approve the file, then sign in to servers that use the browser. Run both from the project directory:

```bash
aura mcp trust
aura mcp login notion --project
```

What was checked in this distribution:

| Item | Checked | Not checked |
| --- | --- | --- |
| DuckDuckGo server | A real search | |
| Notion, Linear, Sentry, Vercel, Netlify, Cloudflare | Sign-in up to the approval page | Approval and tool calls |
| GitHub | Nothing beyond its documentation | Connection and tool calls |

Figma's server refused to register Aura Code, so sign-in does not work there.

Aura Code registers itself with each service under the name Aura Code. For a service that refuses registration, create an OAuth app there and set its client ID as `oauth.clientId` in the server's MCP entry.
