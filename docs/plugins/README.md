# 写一个 Aura Code Plugin

本文是外部作者的上手路径：从零到一个可以安装的 Plugin 包。目标是让你在本地
先校验格式，避免别人安装时才发现问题。

## 1. 先跑通环境

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install
bun run verify --profile docs
```

最后一条必须先通过。它验证的是本仓库自身的公开边界，能跑通说明你的环境是对的——
这是整条路径的信任锚点。

## 2. 创建一个 Plugin 包

一个 Plugin 是一个独立目录，根下必须有 `.aura-plugin/plugin.json`：

```text
my-plugin/
  .aura-plugin/plugin.json
  skills/research/SKILL.md
  my-tool.mcp.json
```

最小的 manifest：

```json
{
  "schemaVersion": 1,
  "name": "my-plugin",
  "version": "0.1.0",
  "description": "一句话说明这个 Plugin 做什么。",
  "author": "你的名字或组织",
  "icon": "icon.png",
  "category": "Code",
  "exampleQueries": ["用它做一件具体的事"],
  "mcpServers": ["my-tool.mcp.json"],
  "skills": ["skills/research/SKILL.md"]
}
```

`name` 必须与目录名一致。`category` 只能取 `Office`、`Studio`、`Design & Sites`、
`Code`、`Business`、`Sales`、`Productivity`、`Science & Healthcare`、`Education`、`Other`。
`mcpServers`、`skills`、`hooks` 至少有一项非空。

完整字段与约束见 [Plugin 包格式 V1](package-format-v1.md)。

## 3. 本地校验

```bash
bun tools/plugins/validate-plugin.mjs path/to/my-plugin
```

或用仓库脚本：

```bash
bun run check:plugin path/to/my-plugin
```

它会检查：

- manifest 是否满足 `schemas/plugins/plugin-v1.schema.json`
- 被引用的 MCP / Host Binding 文件是否存在且满足各自 schema，Hook 文件是否存在
- 每个 Skill 的 frontmatter 是否包含与目录一致的 `name` 和非空 `description`
- 路径是否为 V1 允许的 portable ASCII path（禁止绝对路径、`..`、反斜杠、Windows 保留名）

退出码 `0` 表示通过，`1` 表示发现问题，`2` 表示用法错误。

## 4. 安装与分享

把包放进公开的 GitHub 仓库，其他人就能用一条命令安装：

```bash
aura plugin add https://github.com/<owner>/<repo>
```

插件安装后立即启用，命令会输出安装的 commit 以及包含的 Skill、MCP server、子代理和 Hook 数量。之后可以用
`aura plugin list`、`aura plugin disable <name>` 和 `aura plugin remove <name>` 管理。
Aura Code 没有官方插件市场，也不会审核第三方包：安装前请自行阅读包内容。

## 5. 这条校验不覆盖什么

以下检查在安装时执行，不在 `validate-plugin.mjs` 里：

- archive 体积与 entry 上限、`content_digest` 计算
- icon 的真实字节校验
- Skill、Hook、MCP 能否真正运行

因此校验通过只说明包**格式正确**，不说明包**内容合格**。

## 6. 参考

| 主题 | 文档 |
| --- | --- |
| 包格式、路径契约、安全上限、digest | [package-format-v1.md](package-format-v1.md) |
| Host Binding 扩展 | [host-bindings.md](host-bindings.md) |
| JSON Schema | `schemas/plugins/` |
| 路径与 digest 参考向量 | `test-vectors/plugins/` |
