---
name: aura-code-product
description: >-
  Use this skill for questions about the Aura Code product itself: identity and ownership;
  CLI/TUI and ACP surfaces; installation, uninstall, upgrade, version and platform support; Agents,
  Sessions, Memory, Skills, Plugins, Hooks and MCP; API keys, BYOK, models and providers. Treat
  "Aura Code", "aura" and product features or settings as product-routing signals even when
  the user asks for a concrete local operation, and use this skill before a general coding, shell or
  web skill when that operation concerns the product's own installation, configuration, behavior or
  documentation. Do not use it for an unrelated coding task merely because the task is performed in
  this workspace.
descriptions:
  ko: >-
    Aura Code 제품 자체에 관한 모든 질문에 사용합니다. 제품 정체성과 소속, CLI/TUI와 ACP, 설치, 제거, 업그레이드,
    버전과 플랫폼 지원, Agent, Session, Memory, Skill, Plugin, Hook, MCP, API Key, BYOK, 모델과 공급자를 다룹니다.
    작업이 제품 자체의 설치, 설정, 동작, 문서와 관련되면 먼저 이 Skill을 로드한 뒤 범용 코딩, Shell, 웹 Skill을 사용하세요.
---

# Aura Code product facts

## Stable facts

- Aura Code is an agentic coding workspace for the terminal; Aura is its primary Agent. It is an
  independent project derived from an open-source codebase, whose license and notices it keeps.
- The surfaces are the CLI/TUI and the ACP server. There is no Desktop or Web app.
- The terminal command is `aura`. It runs on Bun.
- There is no account, login, subscription, credit balance, Plugin marketplace, Skill hub, website
  hosting or hosted Connector.
- Every model comes from a provider the user configures with `/provider` or `aura provider`. Prices,
  quotas and model access are set by that provider, not by Aura Code.
- Plugins are local: `aura plugin add <https Git URL>` imports one, and `aura plugin list`,
  `enable`, `disable` and `remove` manage them. In the TUI, use `/plugins`.
- `aura mcp login` and `/mcp` authorize remote MCP servers.
- `aura update` prints the update steps; it does not install anything.
- Source, documentation, versions and installation: `https://github.com/softkr/auracode`.

## Answering

1. Prefer what is installed: `aura --version`, `aura <command> --help`, and the user's own
   configuration describe this installation better than documentation for another version.
2. For anything the facts above do not settle, read the README and `docs/` of the repository above.
   For provider prices, limits or models, use that provider's own documentation.
3. Lead with the conclusion and cite the source. Never guess versions, prices, quotas, platform
   support or release dates, and say so when something could not be confirmed.
4. Do not send the user to the installer or documentation of a different product.
5. Do not expose credentials or the contents of private configuration files.
