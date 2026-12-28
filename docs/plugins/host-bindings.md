# Aura Code Plugin V1 — 可选 Host Binding 扩展

Host Binding 是 manifest V1 的可选属性，让 Plugin 声明“希望复用 Host 已提供的一项原生能力”。
它只描述依赖和映射请求，不包含能力实现，不启动额外进程，也不绕过 Host 的版本、surface
和安全策略。未声明该属性的插件行为不变。

## 1. 包结构

```text
<plugin-name>/
  .aura-plugin/plugin.json
  bindings/<binding-name>.binding.json
  skills/<skill-name>/SKILL.md
  <icon>
```

manifest 用可选数组 `hostBindings` 引用 Binding 文件；省略或空数组都表示不声明。路径必须匹配
`bindings/<name>.binding.json`，同一引用不能重复。

## 2. Binding V1

Binding 文件遵循 [`host-binding-v1.schema.json`](../../schemas/plugins/host-binding-v1.schema.json)：

```json
{
  "schemaVersion": 1,
  "bindingId": "browser-control",
  "logicalToolName": "browser.control",
  "hostCapability": { "id": "browser.use", "version": 1 },
  "requiredSkills": ["control-in-app-browser"],
  "allowedSurfaces": ["interactive"]
}
```

- `bindingId`：包内稳定且唯一的 Binding 标识；运行时据此生成
  `plugin:<plugin-name>:<bindingId>` 引用。
- `logicalToolName`：包内的逻辑能力名，只在包内判重；不直接用作模型 `tools[]` 中的工具名。
- `hostCapability`：Host 契约的 id 与整数版本；是否存在匹配的 Adapter 由 Host 决定。
- `requiredSkills`：必须精确引用同一 manifest 已声明的 Skill name，区分大小写，匹配
  `[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*`，最多 128 字符。这些 Skill 对当前 Turn 可用时
  Binding 才能解析。
- `allowedSurfaces`：V1 只允许 `interactive`，其他 surface 默认 fail closed。

同一包的 `bindingId` 和 `logicalToolName` 分别唯一。未知字段、未知 surface、缺失 Skill 和
重复值会让整个包被拒绝。

## 3. 每次调用仍需通过安全检查

当前 Host 没有匹配的 capability 时，Binding 不产生任何工具，包内其他能力照常工作。
工具可见或插件已安装，都不等于当前动作已获授权：Host 针对真实目标工具名和真实参数执行
PreToolUse、权限检查及调用来源记录，再调用 Adapter。未知引用返回失败，错误信息不列出
内部注册表的其他工具。
