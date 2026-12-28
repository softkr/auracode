<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/wordmark-light.svg">
    <img src="docs/assets/wordmark-light.svg" alt="Aura Code" width="760">
  </picture>
</p>

<h1 align="center">Aura Code</h1>
<p align="center">开源 Agentic Coding Harness 与本地运行时 —— 涵盖交互式终端 TUI、Headless CLI、TypeScript 与 Python SDK、ACP 服务及 Bunny 多工作线协调器。</p>
<p align="center">
  <a href="#快速开始"><strong>安装</strong></a> ·
  <a href="#核心能力">核心能力</a> ·
  <a href="#多端接入与-sdk">SDK 与 ACP</a> ·
  <a href="#bunny-协调器预览">Bunny 预览</a> ·
  <a href="docs/README.md">文档</a> ·
  <a href="CONTRIBUTING.md">参与贡献</a>
</p>
<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>
<p align="center">
  <img src="docs/assets/source-preview.svg" alt="Source preview">
  <img src="docs/assets/bun.svg" alt="运行时：Bun 1.5.0 或更高版本">
  <a href="LICENSE-STATUS.md"><img src="docs/assets/license.svg" alt="First-party default license: MIT"></a>
</p>

**Aura Code（`aura`，v0.8.5）** 将交互式终端编码 Agent 与进程内 Agentic Runtime 融为一体。通过 BYOK 接入兼容 OpenAI、Anthropic 和原生 Google Gemini 协议的模型——无论是在终端交互开发、CI 流水线批处理、TypeScript 与 Python 业务代码调用，还是在支持 Agent Client Protocol（ACP）的编辑器中使用，底层都共享同一套会话与工具运行时。Aura Code 运行在 [Bun](https://bun.sh) 上。

Aura Code 不需要任何厂商账号，也不发送遥测数据。模型来自你配置的 API Key 提供方或 ChatGPT（Codex）登录；网页搜索无需账号即可使用，其他能力可通过 [MCP 服务与 GitHub 插件](docs/examples.md#6-add-more-services)添加。第三方来源与许可见[第三方声明](THIRD_PARTY_NOTICES.md)。

| 核心支柱 | 仓库已开源能力 |
| --- | --- |
| **Bunny 协调器（预览）** | 面向多事项并行的“AI Chief”长程主对话，内置 SQLite 工作状态账本、分段上下文压缩、多事项工作线（`/space`）、后台委派任务与交付物浏览面板（`/library`）。 |
| **PTC 与上下文工程** | 默认开启 QuickJS WebAssembly 沙盒工具编排（`run_code`）、会话级 `store` / `load` 与脚本复用，配合保留可用命令和失败路径的缓存友好型自动压缩。 |
| **多端统一运行时** | 交互式终端 TUI（`aura`）、Headless CI 执行与代码审查（`aura exec` / `exec review`）、[TypeScript](packages/code-sdk/README.md) 与 [Python](packages/code-sdk-python/README.md) SDK 及 ACP 编辑器服务（`aura acp`）。 |
| **开放模型、MCP 与沙盒** | 支持四协议 BYOK（OpenAI、Anthropic、Gemini）、多模态体积预算、远程 MCP OAuth + `tool_search` 按需披露、Plugin V1 + Hooks、无头浏览器 `run_script` 与原生系统沙盒。 |

<p align="center"><a href="docs/architecture.md">了解运行时架构边界 →</a> · <a href="packages/tui/CHANGELOG.zh-CN.md">查看 0.8.5 更新日志 →</a></p>

## 核心能力

### Agentic Harness 与程序化工具编排（PTC）

- **默认开启 QuickJS 沙盒工具编排（`run_code`）**：Agent 无需每轮单次往返调用工具，而是直接在内置 QuickJS WebAssembly 沙盒中编写 JavaScript 程序，单轮并发编排 `read`、`grep`、`glob`、`web_fetch` 等调用，在沙盒内完成大输出过滤与结构化聚合，仅将精简结论带回模型上下文。配合可选的会话级 `store` / `load`（`beta.ptcStore`）与可复用脚本（`beta.ptcScripts`）进一步降低多步任务上下文膨胀；如需传统直调可传入 `--no-ptc`。
- **缓存友好的上下文压缩工程**：基于 Token 预算自动触发压缩（支持 `compactionTriggerAt`、独立 `compaction.model` 及 BYOK 提示词缓存前缀复用），在归纳长对话的同时保留可直接复用的命令与已排除的失败路径；随时可通过 `/context`、`/compact`、`/fork`、`/rewind` 检视或重塑会话历史。
- **高韧性长程执行**：统一重试预算自动遵循 `Retry-After` 与限流重置响应头，支持断流续接、重复循环检测，以及思考耗尽输出上限时的自动精简重试。

### 多智能体协作、并发旁路问答与 Bunny 协调器

- **Subagents 与 24 小时后台任务**：支持将代码检索、开发或验收委派给内置子代理（`explore`、`worker`、`verifier`）、自定义 Agent 或插件子代理；后台 Shell 命令支持最长 24 小时 `timeout_ms`（`86400000` ms），可通过 `/tasks` 实时查看进度。
- **并发旁路提问（`/btw`）**：主任务长时运行期间，随时通过 `/btw`（含 ACP 编辑器侧 `aura/session/btw`）基于最新已提交边界发起并发旁路问答，既不打断主任务执行，也不污染主对话上下文。
- **Plan、代码审查与 `/goal` 目标自治**：支持 `Shift+Tab`（或 `/plan`，`Ctrl+O` 展开全文）切换规划模式，用 `/review` 或 `aura exec review` 审查本地 Git 变更，用 `/goal` 设置带 Token 预算的多轮自治目标，并在源码/测试构建中通过 `/advisor`（`--advisor`）搭配第二模型做架构权衡评审。
- **Bunny 协调器（架构预览）**：仓库已完整开源多工作线“AI 幕僚长”协调运行时（`packages/local-runtime-v2/src/service/bunny`），内置 SQLite 工作状态账本、分段上下文压缩、多事项工作线（`/space`）、后台委派任务与交付物面板（`/library`）。

### 开放模型生态、多模态输入与安全扩展

- **四协议 BYOK**：支持接入 `anthropic-messages`、`openai-completions`、`openai-responses` 及原生 `google-generative-ai`（Gemini）协议的自定义端点，支持多 Key 轮询（`options.apiKeys`）与自定义中转鉴权头。
- **多模态与媒体体积预算**：在声明支持的模型上处理图像、PDF、音频与视频输入，内置统一的 `requestMedia` 编码预算与超限请求（HTTP 413）自动降级重试。
- **远程 MCP OAuth 与渐进式工具披露**：通过 `/mcp` 或 `aura mcp login <name>` 完成远程 OAuth MCP 服务授权（覆盖用户配置、项目 `.mcp.json` `--project`、本地插件 `--plugin`，以及 SSH 下的 `--no-browser` 回调粘贴）；项目 `.mcp.json` 中的服务需先用 `aura mcp trust` 批准才会启用；当 MCP 工具超过 64 个或 Schema 体积过大时，自动通过 `tool_search` 按需加载。
- **Plugin V1、Hooks 与原生系统沙盒**：支持用 `aura plugin add <url>` 从 GitHub 安装插件，也支持本地插件（已公开 [Plugin V1 包格式规范](docs/plugins/package-format-v1.md)、JSON Schema 与零依赖校验器 `bun run check:plugin`）、同步生命周期 [Hooks](docs/hooks.md)、带 QuickJS `run_script` 的受控标签页无头浏览器、可恢复回收站删除保护及跨平台原生沙盒（`third_party/sandbox-runtime`）。

哪些能力需要联网，见[能力与服务边界](docs/tui-capabilities.md)。

## 多端接入与 SDK

所有接入形态均驱动同一套本地运行时与持久化会话存储（默认位于 `~/.aura`，指定 `--profile <name>` 或 `AURA_PROFILE` 时位于 `~/.aura-<name>`）。

| 接入面 | 启动入口 | 适用场景 |
| --- | --- | --- |
| **交互式 TUI** | `aura [prompt]` | 日常终端编码、规划与 diff 审阅、交互式权限确认、`/btw` 旁路问答与会话管理。 |
| **Headless CLI** | `aura exec [prompt]` | CI/CD 流水线、Shell 脚本批处理、`--output-schema` 结构化输出与自动化评测。 |
| **Headless 代码审查** | `aura exec review` | 自动审查工作区已暂存、未暂存与未跟踪的本地代码变更。 |
| **TypeScript SDK** | [packages/code-sdk](packages/code-sdk/README.md) | 零运行时依赖，在 Node.js 或 Bun 服务、CI 机器人或编排器中以编程方式驱动多轮会话。 |
| **Python SDK** | [packages/code-sdk-python](packages/code-sdk-python/README.md) | 面向 Python 3.10+，提供异步（`Aura Code`）与同步阻塞（`SyncAura`）多轮会话及流式事件接口。 |
| **ACP 服务** | `aura acp` | 接入支持 Agent Client Protocol 的编辑器与客户端（Zed、JetBrains、Neovim 等）。 |

SDK 尚未发布到 npm 或 PyPI，请按各自 README 的说明从本地仓库安装。

<details>
<summary><strong>TypeScript SDK 示例</strong></summary>

```ts
import { Aura Code } from "@softkr/auracode-sdk";

const aura = new Aura Code();
const thread = aura.startThread({
  cwd: "/path/to/repo",
  permission: "smart",
});

const turn = await thread.run("定位并修复失败的单测", {
  files: ["./ci.log"],
  timeoutMs: 10 * 60_000,
});
console.log(thread.id, turn.finalResponse, turn.usage);
```

流式读取（`runStreamed`）、会话续跑（`resumeThread`）与 CLI 路径解析规则见 [packages/code-sdk/README.md](packages/code-sdk/README.md)。

</details>

<details>
<summary><strong>Python SDK 示例</strong></summary>

```python
import asyncio
from auracode import Aura Code, ThreadOptions


async def main() -> None:
    client = Aura Code()
    thread = client.start_thread(ThreadOptions(cwd=".", permission="smart"))

    turn = await thread.run("用一句话概括这个仓库的架构。")
    print(turn.final_response, turn.usage)

    # 保存 thread.id，稍后在同一工作区恢复该会话
    resumed = client.resume_thread(thread.id, ThreadOptions(cwd="."))
    print((await resumed.run("列出顶层 packages 目录下的子包。")).final_response)


asyncio.run(main())
```

同时内置同步客户端 `SyncAura` 与异步流式生成器 `run_streamed()`，详见 [packages/code-sdk-python/README.md](packages/code-sdk-python/README.md)。

</details>

<details>
<summary><strong>Headless CLI 与 ACP 示例</strong></summary>

```bash
# 在 CI 中以流式 JSON 运行非交互任务
aura exec --cwd /path/to/repo --permission smart --output-format stream-json "修复 lint 报错"

# 自动审查本地未提交变更并输出报告
aura exec review --cwd /path/to/repo -o review-report.md

# 由编辑器启动的 stdio ACP 服务
aura acp
```

`aura acp` 支持 `--profile <name>`、`contextWindow` 上下文窗口配置与用量上报、带 `session/set_model` 的结构化 `models` 目录，以及并发 `aura/session/btw` 旁路提问。

</details>

## 快速开始

### 1. 安装 Aura Code

需要 Git 与 **Bun 1.5.0 或更高版本**，支持 macOS 与 Linux。Windows 源码构建尚未在 Bun 上测试。

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install
bun run build
(cd dist && bun link)
```

`bun link` 会把 `aura` 命令放入 Bun 的全局 `bin` 目录，请确认该目录已在 `PATH` 中。该命令运行的是本地仓库中的构建产物，请保留仓库目录。验证安装：

```bash
aura --version
aura --help
```

目前没有发布 npm 包或安装器。请不要从 npm 安装 `aura-code`：该名称属于一个无关项目。详见[安装指南](docs/installation.md)。

### 2. 添加 API Key

启动 `aura` 并打开 `/provider`：选择已知提供方、添加自己的端点，或使用 ChatGPT（Codex）登录。通过 `/model` 切换模型或思考强度。如需在 shell 中添加提供方，见下文。

用户数据保存在 `~/.aura`（通过 `--profile <profile>` 或 `AURA_PROFILE` 选择配置集时为 `~/.aura-<profile>`）。`AURA_DATA_DIR` 或 `MAVIS_DATA_DIR` 可覆盖该目录。查找或清理配置与会话前，请参阅[配置与数据](docs/installation.md#configuration-and-data)。

<details>
<summary><strong>使用自己的 API Key（BYOK：OpenAI、Anthropic 或 Google Gemini）</strong></summary>

先在当前 shell 中设置环境变量 `AURA_PROVIDER_API_KEY`，再添加提供方（请将示例地址、协议格式和模型名替换为实际配置）：

```bash
aura provider add --name my-provider --base-url https://example.com/v1 \
  --api-format openai-completions --model my-model \
  --api-key-env AURA_PROVIDER_API_KEY --use
aura
```

对于已知提供方（例如 `https://api.anthropic.com` 或 `https://api.deepseek.com`），可省略 `--api-format` 和 `--model`：只需地址和 Key，`/model` 会列出截至当前安装版本每个系列的最新模型。

支持的 `--api-format` 协议：`openai-completions`、`openai-responses`、`anthropic-messages` 与 `google-generative-ai`。

`--use` 会先测试第一个模型，成功后保存并设为默认模型；连接测试失败时不保存。省略 `--use` 则仅保存而不测试或切换默认模型。对于自定义或本地模型，可添加 `--context-limit 32768 --output-limit 4096`（正安全整数，应用于每个重复传入的 `--model`），支持图像输入时可加 `--support-image`。使用 `aura provider list --json` 查看已配置上限；连接检查与单次运行 `--model` 覆盖用法见[模型示例](docs/examples.md#2-choose-your-own-model)。

通过该命令添加的提供方保存在当前 profile `config.yaml` 的 `custom_provider` 下（支持通过 `options.apiKeys` 配置多 Key 轮询）。若第三方中转端点提供 Anthropic 兼容接口且要求 `Authorization: Bearer` 鉴权，可在 `config.yaml` 中配置自定义 headers，详见[第三方中转与自定义鉴权头](docs/examples.md#third-party-relays-and-custom-auth-headers)。

</details>

### 3. 在自己的项目中使用

进入项目目录直接启动交互式 TUI，或在启动时附上任务描述：

```bash
cd /path/to/your/project
aura "查找失败的单测，修复实现并运行相关测试验证。"
```

使用 `aura init .` 分析代码库并生成或更新 `AGENTS.md` 项目指引。之后可通过 `aura --continue` 恢复当前工作区最近一次会话，或用 `aura --session` 打开会话选择器。

| 操作 | 快捷键 / 斜杠命令 |
| --- | --- |
| 发送消息，或在运行中引导当前回合 | `Enter`（或 `/steer <message>`） |
| 在任务运行中将后续消息加入队列 | `Alt+Enter` |
| 不打断当前任务发起并发旁路提问 | `/btw <question>` |
| 引用工作区文件或目录 | `@` |
| 切换 Plan Mode / 查看完整计划 | `Shift+Tab`（Plan Review 中按 `Ctrl+O`） |
| 切换权限模式（`ask`、`auto`、`full`） | `Alt+M`（或 `/permission`） |
| 启动时跳过权限确认（仅本次运行） | `aura --dangerously-skip-permissions` |
| 审查本地变更 / 管理自治目标与后台任务 | `/review` · `/goal` · `/tasks` |
| 查看上下文占用、压缩、分叉或回退历史 | `/context` · `/compact` · `/fork` · `/rewind` |
| 管理模型、MCP 服务、插件与偏好设置 | `/model` · `/mcp` · `/plugins` · `/settings` |
| 中断正在运行的任务或关闭面板 | `Esc` |

<details>
<summary><strong>轻量对话模式（<code>--mode lightweight</code>）与交互式上手示例</strong></summary>

**轻量对话模式**：对于不需要访问本地文件或工具的通用问答，可使用 `aura --mode lightweight "解释 DNS 缓存的工作原理。"` 或 `aura exec --mode lightweight "概述 CAP 定理。"` 创建新会话。轻量模式不加载工作区指令、Skills、memory 块、MCP Schema 与本地工具；会话模式在根会话创建时固定（不可与 `--session` 或 `--continue` 混用，子代理、`/compact` 与 ACP 保持标准模式）。

**Pocket Pet 交互式示例**：用两条提示词从零依赖浏览器小宠物做出带长按暂停与庆祝动画的番茄钟：

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
node examples/pocket-pet/setup.mjs ../my-pocket-pet
cd ../my-pocket-pet && node serve.mjs
```

浏览器访问 `http://127.0.0.1:4173`（也可在仓库根目录运行 `node examples/pocket-pet/serve.mjs finished` 并加 `?demo=1` 直接体验 10 秒演示成品）。让 CLI 修改代码需要已配置的 API Key，模型调用可能产生费用。

[Pocket Pet 完整教程](examples/pocket-pet) · [小型代码修复示例](examples/clamp) · [模型、搜索与 MCP 示例](docs/examples.md)

</details>

## Bunny 协调器预览

`0.8.5` 版本在 `packages/local-runtime-v2/src/service/bunny` 与 `packages/tui/src/tui/features/bunny` 中完整开源了 **Bunny**——Aura Code 面向并行长程工作的协调器 Agent（“AI Chief”）。不同于在多个孤立会话间反复补充背景，Bunny 围绕一段长期延续的主对话组织工作：

- **工作状态账本与分段压缩**：在独立 SQLite 存储（`bunny-store`）中持久化事项空间、目标上下文与任务状态，并对早期对话做原地分段压缩。
- **事项工作线（Spaces）与后台委派（Assignments）**：按事项组织多条并行工作流，将耗时编码与执行委派给后台任务会话，并通过只读辅助子代理（`explore`、`verifier`）独立核验产出。
- **专属 TUI 交互命令**：使用 `/space [query | clear]` 查看或切换当前事项，`/library` 浏览所有交付文件并一键跳转至产出该文件的任务会话，`/tasks` 查看后台任务，`/new-bunny [message]` 在保留长期账本的前提下原地开启新对话片段。

**如何体验 Bunny**：Bunny 默认关闭。可通过环境变量在交互式 TUI 中进入 Bunny 主对话：

```bash
AURA_TUI_DEFAULT_AGENT=bunny aura
```

## 仓库架构与从源码构建

`TUI / exec / ACP → CliService → Local Applications → Session / Turn / Bunny / Agent Services → Pi / 模型提供方 / 沙盒工具链`

| 目录路径 | 模块职责 |
| --- | --- |
| `packages/tui` | 交互式终端界面、Headless `aura exec` / `exec review` 与 `aura acp` 适配器。 |
| `packages/local-runtime-v2` | 进程内会话、队列、Turn 编排、上下文压缩、Memory 与 Bunny 协调器核心服务。 |
| `packages/harness` 与 `packages/agent-core` | Agent 执行主循环、系统提示词拼装、Token 估算与缓存断点、流式重试恢复引擎。 |
| `packages/agent-modules/*` | 模块化运行时能力：`context-manager`、`mcp`、`permission`、`plugin-hooks`、`skills`、`goal`、`cron`、`background-task`、`runaway-guard`、`system-reminder`、`session-report`、`conversation-contract`。 |
| `packages/agent-tools` 与 `packages/browser-core` | 文件/检索/Shell 工具集、QuickJS PTC `run_code` 沙盒宿主，以及受控标签页无头 Chrome 自动化。 |
| `packages/local-runtime` | SQLite 持久化（`bun:sqlite`）、权限与通道桥接。 |
| `packages/code-sdk`、`packages/code-sdk-python` | TypeScript SDK 与 Python SDK。 |
| `third_party/pi-mono` 与 `third_party/sandbox-runtime` | Vendored 模型协议/终端基础库，以及带原生完整性校验的跨平台系统沙盒运行时。 |

### 基于源码开发

[快速开始](#快速开始)已经是从源码构建。修改代码后，重新构建并直接运行本地仓库：

```bash
bun install --frozen-lockfile
bun run build
bun run aura
```

在 Windows 上，请将源码放在本地 NTFS 卷并避开云同步目录，并在 `bun install` 前运行 `bun scripts/check-windows-source-location.mjs`。

本仓库当前源码版本为 **0.8.5**（`package.json` 与 `packages/tui/package.json`）。详见[源码边界说明](docs/architecture.md)。

## 卸载

卸载前请先关闭正在运行的 Aura Code 会话（包括编辑器中的 ACP 集成），移除命令，再在保存本地修改后删除克隆的仓库目录：

```bash
cd /path/to/auracode/dist && bun unlink
```

<details>
<summary><strong>可选：删除本地用户数据</strong></summary>

卸载会保留用户数据。默认目录为 `~/.aura`，其中保存设置、Key 与会话。请先按[配置与数据](docs/installation.md#configuration-and-data)核实实际数据目录并做好备份。以下命令仅适用于默认目录：

```bash
# macOS / Linux / WSL — 永久删除默认用户数据
rm -rf -- "$HOME/.aura"
```

命名 profile 使用 `~/.aura-<profile>`，`AURA_DATA_DIR` 或 `MAVIS_DATA_DIR` 可指定其他路径。请仅删除确认不再需要的具体目录（切勿使用通配符批量删除）。

</details>

## 文档与贡献

- **使用指南**：[安装与更新](docs/installation.md) · [使用示例](docs/examples.md) · [TUI 更新日志（中文）](packages/tui/CHANGELOG.zh-CN.md) · [TUI 状态栏配置](packages/tui/docs/status-line-config.md)
- **插件与扩展**：[开发一个 Plugin](docs/plugins/README.md) · [Plugin V1 包格式规范](docs/plugins/package-format-v1.md) · [Hook 消息机制](docs/hooks.md)
- **SDK 与 ACP**：[TypeScript SDK](packages/code-sdk/README.md) · [Python SDK](packages/code-sdk-python/README.md)
- **架构与治理**：[全部文档索引](docs/README.md) · [架构与源码边界](docs/architecture.md) · [能力覆盖与隐私边界](docs/tui-capabilities.md) · [贡献指南](CONTRIBUTING.md) · [安全报告策略](SECURITY.md)

项目文档以英文为主，本页为 [英文 README](README.md) 的简体中文镜像译文。

目前仅接受仓库协作者提交代码和文档 Pull Request。如果你不是协作者，但有想法或方案，欢迎先通过 [Issue](https://github.com/softkr/auracode/issues/new/choose) 交流讨论。提交报告时请移除密钥、账号信息和私人项目内容。

## 反馈与联系

请通过 [GitHub Issues](https://github.com/softkr/auracode/issues/new/choose) 报告 Aura Code 的 Bug、功能建议与使用问题，并注明 `aura --version`、运行入口与最小复现步骤。报告中请移除凭据和私人项目内容。安全漏洞请按[安全报告指南](SECURITY.md)私密报告。

## 许可

第一方代码默认采用 [MIT](LICENSE) 许可；文件或子包带有独立许可声明时保留原许可。依赖与媒体资源的许可说明详见[第三方声明](THIRD_PARTY_NOTICES.md)与[许可状态](LICENSE-STATUS.md)。
