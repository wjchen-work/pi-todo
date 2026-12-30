<div align="center">

# 📝 pi-todo

**为 pi 编码代理提供一份内存态 todo 列表，行为对齐 Claude Code 的 TodoWrite。**

把一份带 `content`、`status`、`activeForm` 的真实任务清单交到模型手里——
在当前会话内以简洁的 widget 形态呈现在编辑器正上方。

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![pi](https://img.shields.io/badge/pi-extension-7c3aed)](https://github.com/earendil-works/pi-coding-agent)
[![typescript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![repo](https://img.shields.io/badge/repo-pi--todo-181717?logo=github)](https://github.com/wjchen-work/pi-todo)

[English](./README.md) · [简体中文](./README_zh.md)

</div>

---

## ✨ 它是什么

`pi-todo` 是 [pi 编码代理](https://github.com/earendil-works/pi-coding-agent) 的扩展。
它的行为与逻辑对齐 Claude Code 的 `TodoWrite` 工具：

- 单一工具 **`TodoWrite`**，输入是**完整的 todo 列表**：
  `todos: [{ content, status, activeForm }]`，每次调用整体替换列表。
- 每条 todo 含祈使句形式的 `content`（如 `"Run tests"`）、`status`
  （`pending` / `in_progress` / `completed`）以及现在进行时形式的 `activeForm`
  （如 `"Running tests"`）。
- 当所有条目都是 `completed`（包括空列表）时，存储的列表会重置为空，
  但工具结果仍返回传入的列表——与 Claude Code `TodoWriteTool.call()` 一致。
- 工具描述/prompt、结果文案、以及每 10 轮的 todo 提醒均对齐 Claude Code。
- 状态仅存活于当前会话内存中，不落盘。

而你，会在**编辑器正上方**看到一个简洁、实时的面板——
始终知道模型正在做什么、还剩什么。

---

## 👀 长这样

> 编辑器上方的 widget 对齐 Claude Code 的 `TaskListV2` 样式：

```
◼ 修复登录鉴权问题              ← in_progress（加粗，图标着色）
  正在修复登录鉴权问题…          ← in_progress 时展示 activeForm
◻ 运行测试                     ← pending
✔ 更新 README                  ← completed（变暗 + 删除线，图标绿色）
 … +2 completed
```

- 图标与 Claude Code 一致：`◼` in_progress、`◻` pending、`✔` completed。
- 可见条数动态计算：`rows <= 10 ? 0 : min(10, max(3, rows - 14))`。
- 列表超出可见条数时，按「30 秒内完成 → in_progress → pending → 较早完成」
  的优先级展示，被隐藏部分以暗色计数汇总收尾。
- 空状态：widget 完全隐藏——在添加第一条 todo 之前，编辑器上方不会渲染任何内容。

### 状态生命周期

| 状态           | 含义                                  |
| -------------- | ------------------------------------- |
| `pending`      | 已规划但还未开始                      |
| `in_progress`  | 正在处理（加粗显示，并展示 `activeForm`） |
| `completed`    | 已完成；变暗 + 删除线                 |

没有逐条操作命令。模型通过传入完整数组调用 `TodoWrite` 来更新列表；
全部完成时列表自动清空。

---

## 📦 安装

`pi-todo` 是一个 [pi package](https://github.com/earendil-works/pi-coding-agent#pi-packages)，
直接从 git 仓库安装即可：

```bash
pi install git:https://github.com/wjchen-work/pi-todo.git
```

安装后用 `pi config` 启用扩展，或在项目的 `.pi/settings.json` 中显式启用。

---

## 🚀 使用方法

安装并启用后，**你不需要手动调用任何命令**——
模型在处理多步任务时会主动使用 `TodoWrite` 工具。正常和 pi 对话即可。

### 自然语言触发示例

> **你**：帮我把这个仓库的 README 重写一下，再加几个单元测试。
>
> **pi（内部）**：
>
> ```
> TodoWrite todos=[
>   {"content":"重写 README","status":"in_progress","activeForm":"正在重写 README"},
>   {"content":"补充单元测试","status":"pending","activeForm":"正在补充单元测试"},
>   {"content":"运行 npm run check","status":"pending","activeForm":"正在运行 npm run check"}
> ]
> ...（处理 README）...
> TodoWrite todos=[
>   {"content":"重写 README","status":"completed","activeForm":"正在重写 README"},
>   {"content":"补充单元测试","status":"in_progress","activeForm":"正在补充单元测试"},
>   {"content":"运行 npm run check","status":"pending","activeForm":"正在运行 npm run check"}
> ]
> ...（全部完成）...
> ```
>
> （编辑器上方的 widget 实时反映状态；全部完成后存储列表自动重置。）

---

## 📁 项目结构

```
src/
├── types.ts    # TodoItem / TodoState / 常量
├── schema.ts   # TodoWrite 工具的 TypeBox 参数 schema
├── prompt.ts   # Claude Code 的 TodoWrite prompt 与 description
├── store.ts    # 内存态 store（整体替换 + 全完成重置）
├── reminder.ts # todo 提醒的轮次计数与消息文案
├── tool.ts     # TodoWrite 工具：execute + renderCall + renderResult
└── widget.ts   # TodoWidget：TUI 组件（TaskListV2 风格）
index.ts        # 扩展入口（位于项目根目录）：注册 widget + 工具 + 提醒
```

---

## 🧑‍💻 开发

```bash
# 安装依赖
npm install

# 类型检查 + ESLint
npm run check

# 仅 lint
npm run lint
```

提交前请确保 `npm run check` 全绿。

### 模块边界

- `store.ts` 与 `widget.ts` 不依赖 pi API，便于单独测试。
- `tool.ts` 是唯一把 `TodoStore` 暴露给 `ExtensionAPI` 的地方。
- `index.ts` 只做组合：建 store → 注册 widget → 注册 tool → 接入提醒。

---

## 📄 许可证

[MIT](./LICENSE) © [wjchen](https://github.com/wjchen-work)

---

## 🙏 致谢

- [pi coding agent](https://github.com/earendil-works/pi-coding-agent) —— 优雅到让人想写扩展的最小编码代理。
- [@earendil-works/pi-tui](https://github.com/earendil-works/pi-tui) —— 拿来画 widget 的 TUI 库。
- [TypeBox](https://github.com/sinclairzx81/typebox) —— 让 schema 与 TS 类型同源。

<div align="center">

**如果这个项目对你有帮助，欢迎 ⭐ 一下！**

</div>
