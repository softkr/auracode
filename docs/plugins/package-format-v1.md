# Aura Code Plugin Package Format V1

本文定义 Aura Code Plugin V1 的包结构、manifest 引用、archive 安全边界和 digest
算法。以本文和仓库内 checked-in vectors 为准。

## 1. 包边界

一个 Plugin 是一个独立的 package root：

```text
<plugin-name>/
  .aura-plugin/plugin.json
  <icon>
  *.mcp.json
  skills/<skill-name>/SKILL.md
  hooks/hooks.json
  bindings/<binding-name>.binding.json
  <其他被能力文件引用的普通文件>
```

- package 根目录直接包含 `.aura-plugin/plugin.json`，不得再套一层 Plugin 目录；
- `content_digest` 覆盖该 package root 的完整文件树；
- manifest 的所有路径均相对 package root，使用 `/`，不得相对 manifest 自身解析；
- 未被 manifest 引用的普通文件仍属于包，也必须进入 digest 和安全上限统计；
- Plugin name 必须与 package 目录名和 manifest `name` 完全一致。

Aura Code 也能读取根目录 `plugin.json`、`.claude-plugin/plugin.json` 和
`.codex-plugin/plugin.json` 格式的包；它们不受本文的 manifest 与路径规则约束。

## 2. Manifest 与能力文件

manifest 使用
[`plugin-v1.schema.json`](../../schemas/plugins/plugin-v1.schema.json)。V1 包含 MCP、Skill、
同步 command Hook，以及可选 Host Binding：

- `mcpServers`：引用一个或多个 `*.mcp.json`，每个文件遵循
  [`mcp-v1.schema.json`](../../schemas/plugins/mcp-v1.schema.json)，文件内使用
  `{ "schemaVersion": 1, "mcpServers": { "<name>": <config> } }`；
- `skills`：引用 `skills/<skill-name>/SKILL.md`。正文必须是 UTF-8、无 BOM，并以 YAML
  frontmatter 开始；frontmatter 至少包含与目录一致的 `name` 和非空 `description`；
- 可选 `hooks`：引用一个或多个 package-relative JSON 文件。文件顶层使用
  `{"hooks":{"<Event>":[{"matcher":"...","hooks":[...]}]}}`。第三版只统计并执行
  `type=command` 且未声明 `async=true` 的 handler；单包最多 64 个可执行 handler，
  单 handler `timeout` 为 1～10 秒。`args`、`shell`、`if`、`asyncRewake` 等兼容扩展字段会使
  当前 handler 被跳过且不计入 `hookCount`，也不再校验其 command 路径、timeout 或 Windows
  override。对于接纳执行的同步 command handler，显式的 `timeout`、`commandWindows` 必须
  为合法值。其他未知 handler 字段被忽略，不改变执行行为或计数；创建时不要依赖这些字段。
  异步 command 与其他 handler 类型不会使同包的
  MCP、Skill 或合法 Hook 失效。`matcher` 推荐使用精确名称或 `|` 分隔的精确
  alternatives（也接受逗号分隔）；matcher 总长度不超过 256。`UserPromptSubmit` 和 `Stop`
  在非空字符串与长度检查后忽略 matcher 内容，建议省略；其他事件不接受正则 matcher。
  工具 matcher 大小写敏感，必须使用 Aura Code 原生名称（`bash`、`read`、`write`、`edit`、
  `task`），不能使用兼容层别名（`Bash`、`Read`、`Write`、`Edit`、`Agent`）。`*` 表示显式
  匹配全部。

可选 `hostBindings` 引用 `bindings/<name>.binding.json`；省略或 `[]` 表示不声明 Host 能力。
声明后仍严格检查路径、重复引用、Binding 结构和必需 Skill 的包内引用；未知字段仍拒绝。
该扩展不改变 manifest 的 `schemaVersion: 1`。
详见 [Host Binding 扩展](host-bindings.md)。

Hook command 的 cwd 是当前 turn workspace，不是 Plugin package。Runtime 会提供
`PLUGIN_ROOT`（以及兼容格式对应的 root 变量）；包内脚本必须使用显式解释器并从该根引用，
例如 `bash "$PLUGIN_ROOT/scripts/cleanup.sh"`。archive 不保留 executable bit，
不要直接执行 `.sh`，也不要引用宿主机上的脚本路径。
Windows override 使用规范字段 `commandWindows`，由 Windows 默认 shell 执行。Runtime 在启动
shell 前展开 `${PLUGIN_ROOT}`，两端均可使用；Windows 也接受 `%PLUGIN_ROOT%`，但不接受
裸 `$PLUGIN_ROOT`。Node 脚本可使用
`node "%PLUGIN_ROOT%\scripts\hook.mjs"`；包内 PowerShell 脚本应使用
`powershell -File %PLUGIN_ROOT%\scripts\cleanup.ps1`（或 `pwsh`）。
运行环境不一定安装了 `node` 等外部解释器。

`plugin.json` 的 `category` 必须是以下展示字符串之一：

```text
Office
Studio
Design & Sites
Code
Business
Sales
Productivity
Science & Healthcare
Education
Other
```

`version` 必须是完整 SemVer，不能带尾随换行。所有 schema 中的标识与路径正则均要求完整
匹配；JSON Schema 的正则使用显式字符串结束断言，避免 `$` 接受末尾换行。

`exampleQueries` 是字符串数组，允许空数组、最多 3 项、每项最多 4,096 个字符；
每个实际元素 trim 后必须
非空。可选的 `displayName` 和必填的 `author` 在 trim 后都必须非空，且分别不得超过 1,024
UTF-8 bytes。`icon` 必填，表示默认/浅色 Logo；可选 `darkIcon` 表示深色 Logo，缺少时回退
`icon`。两者都只允许 PNG、JPEG 或 WebP。

MCP V1 只允许：

- `type: "stdio"`：必须提供 `command`；`command` 必须是 PATH 中的解释器/可执行名，不得
  包含 `/` 或 `\\`。参数不得使用 POSIX、Windows drive 或 UNC 绝对路径；包内脚本通过参数
  中的显式相对路径引用，由运行时解析到 package root；
- `type: "streamable-http"`：必须提供 `url`；
- `type: "sse"`：必须提供 `url`。

V1 不接受 `type: "http"` alias、`auth`、OAuth 或 refresh 字段。其他格式的兼容 reader
接受的额外输入不属于本 schema。

所有 JSON 文件均为 UTF-8、无 BOM 的 JSON object。JSON 空白与 key 顺序不会被运行时重新
canonicalize；它们是普通文件字节，改变后会改变 `content_digest`。

V1 每个 `name+version` 只有一个 universal package，不存在 OS/arch variant、安装脚本或
post-install step。包不能依赖 symlink、源 checkout executable bit 或平台专属 native binary；
需要脚本时应由已声明的跨平台解释器显式启动。

## 3. Universal path contract

V1 为了在 Windows、macOS 和 Linux 上得到同一文件树，只接受 portable ASCII path：

- archive entry 和 manifest reference 必须是相对 POSIX path；
- segment 只允许 `[A-Za-z0-9._-]+`，`.` 和 `..` segment 禁止；
- 禁止绝对路径、盘符、UNC、反斜杠、空 segment、NUL 和控制字符；regular file entry
  与 manifest reference 禁止尾随 `/`。ZIP directory entry 如存在，必须以且仅以一个 `/`
  结尾，reader 去掉该结尾后按同一规则验证；
- 每个 segment 最多 128 bytes，完整 path 最多 512 bytes，最多 16 个 segment；
- Windows reserved basename（`CON`、`PRN`、`AUX`、`NUL`、`COM1`…`COM9`、
  `LPT1`…`LPT9`，包括带扩展名形式）禁止；
- exact duplicate、ASCII case-insensitive collision，以及 file/parent 类型冲突均拒绝；
- symlink、hardlink、device、FIFO、socket 和其他非普通文件 entry 均拒绝。

文件内容可以是任意 bytes；要求文本格式的文件再由对应 schema/validator 校验 UTF-8。因此
中文等 Unicode 内容合法，但 V1 文件名只使用 portable ASCII。未来如需 Unicode path，必须
新增 digest/path contract 版本，不能修改 V1。

## 4. 固定安全上限

运行时必须在写入目标目录前执行同一组 fail-closed 检查：

| 项目 | V1 上限 |
| --- | ---: |
| archive 原始字节 | 64 MiB |
| archive entries（含目录） | 2,048 |
| regular files | 1,024 |
| 单文件解包后字节 | 16 MiB |
| 全部 regular files 解包后总字节 | 64 MiB |
| path bytes | 512 |
| segment bytes | 128 |
| path segments | 16 |

V1 archive 是无 wrapper directory 的 ZIP，且只允许 `STORE`（method 0）：

- 不允许 encryption、data descriptor、ZIP64、multi-disk、archive/entry comment 或 extra field；
- directory entry 必须是零字节 `STORE` entry，且不进入 digest；确定性 archive
  不输出 directory entry；
- `STORE` 使 declared compressed size 必须等于 uncompressed size，从格式上消除压缩炸弹；
- reader 仍须同时验证 archive 大小、entry 数、单文件和累计实际写入字节，不能只信 central directory；
- 校验与解包写入临时目录；全部成功并通过 `content_digest` 后才可原子发布。

## 5. `content_digest`

V1 输出格式：

```text
sha256-tree-v1:<64 lowercase hex>
```

输入是经过第 3、4 节校验后的所有 regular files。directory、mode、mtime、uid/gid 和 archive
entry 顺序不参与 digest；空目录因此不影响结果。文件内容按原始 bytes 参与。

算法：

1. 将 relative path 编码为 ASCII bytes，按 path bytes 升序排列。
2. 初始化 SHA-256，并按顺序写入：

```text
ASCII "AURA-PLUGIN-CONTENT-DIGEST" + 0x00
uint32_be(1)                         # contract version
uint32_be(file_count)
for each file:
  byte 0x46                          # "F"
  uint32_be(path_byte_length)
  path_bytes
  uint64_be(content_byte_length)
  content_bytes
```

3. 将 SHA-256 小写 hex 加上 `sha256-tree-v1:` 前缀。

长度字段使 path/content 边界无歧义。实现必须以 streaming 方式更新 hash，并在读文件过程中
再次执行累计字节上限。

## 6. Deterministic archive 与 `archive_sha256`

确定性 ZIP 按以下 V1 规则构建：

- regular files 按 relative path bytes 升序；
- 只写 file entry，compression method 固定为 `STORE`；
- `version made by` 固定为 Unix 2.0（OS=3、version=20），`version needed to extract`
  固定为 1.0（10）；
- DOS timestamp 固定为 `1980-01-01 00:00:00`；
- internal attributes 固定为 0；external attributes 固定为 Unix regular file `0100644`
  左移 16 位，不依赖源 checkout mode；
- path 均为 ASCII，因此 general-purpose bit flag 固定为 0；extra field、entry comment 和
  archive comment 均为空；
- archive root 直接是 package root。

`archive_sha256` 是最终 ZIP 完整原始字节的 SHA-256 小写 64 位 hex，不带前缀。运行时只需先
验证实际下载 bytes，无需重新构造 ZIP。`archive_sha256` 通过后仍必须执行 entry 安全校验与
`content_digest`，两者不能互相替代。

## 7. Reference vectors

[`content-digest-v1.source.json`](../../test-vectors/plugins/content-digest-v1.source.json) 使用与真实文件树
等价的虚拟 entry 描述合法和拒绝场景；生成结果固定在
[`content-digest-v1.expected.json`](../../test-vectors/plugins/content-digest-v1.expected.json)。

vector 中的 `valid` 只表示 path/archive/digest contract 接受该虚拟文件树，不表示它已经通过
Plugin manifest、Skill frontmatter、MCP schema 等语义校验。例如 empty tree 具有
定义明确的 tree digest，但不是可用的 Plugin。

合法 vectors 覆盖空树、排序、空目录、mode/mtime 忽略、空文件和 UTF-8 内容；拒绝 vectors
覆盖 traversal、反斜杠、Unicode path、大小写/重复冲突、Windows reserved name、symlink、
特殊文件、STORE 之外的压缩方式以及单文件/累计大小边界。

任何语言的实现均应直接读取 checked-in expected vectors 做测试。只有在有意新增 contract
版本或补充不改变语义的场景时，才更新 expected vectors 并 review diff。
