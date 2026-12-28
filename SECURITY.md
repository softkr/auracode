# Security

Maintainers prioritize security issues on the default branch; no support period for older versions or response SLA has been committed.

Report vulnerabilities in Aura Code through [GitHub private vulnerability reporting](https://github.com/softkr/auracode/security/advisories/new). If that page is unavailable, open a public issue that only asks for a private contact, without any details. Do not put credentials, exploit details, or real user data in public issues.

Include the affected version, operating system and Bun version, a minimal reproduction, expected and actual permission boundaries, and necessary redacted evidence. Use synthetic files and dedicated test accounts; do not test other people's accounts or infrastructure.

## Data and service boundaries

- The active data directory stores ChatGPT (Codex) and MCP sign-in tokens, provider configuration (including API keys in `config.yaml`), and sessions. The default is `~/.aura` (or `~/.aura-<profile>` when a profile is selected). Environment overrides can select another directory. Follow [Configuration and data](docs/installation.md#configuration-and-data) to identify it. Restrict local access to every data directory you have used and keep them out of Git, including old profiles. They are not shareable project configuration.
- The built-in `web_search` tool sends the search query to Exa (`mcp.exa.ai`), plus `EXA_API_KEY` when it is set.
- Models, MCP servers, and plugins may contact external services. Those services continue to control authorization and credits; source access does not grant access to accounts or third-party resources.
- Permissions and sandboxing do not replace review of untrusted plugins, MCP servers, and shell commands. Operations that the local permission rules cannot decide ask for confirmation.
- If credentials leak, revoke or rotate them with the service first, then remediate files and Git history. Deleting the current file does not remove historical copies.

Scan source, Git history, and build artifacts separately. A passing scan does not guarantee the absence of unknown vulnerabilities.
