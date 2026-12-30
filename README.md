<div align="center">

# 📝 pi-todo

**An in-memory todo list for the pi coding agent, mirroring Claude Code's TodoWrite.**

Give your model a real task list — `content`, `status`, and `activeForm` — that shows up as a tidy widget above the editor for the current session.

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![pi](https://img.shields.io/badge/pi-extension-7c3aed)](https://github.com/earendil-works/pi-coding-agent)
[![typescript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![repo](https://img.shields.io/badge/repo-pi--todo-181717?logo=github)](https://github.com/wjchen-work/pi-todo)

[English](./README.md) · [简体中文](./README_zh.md)

</div>

---

## ✨ What it is

`pi-todo` is an extension for the [pi coding agent](https://github.com/earendil-works/pi-coding-agent).
Its behavior and logic follow Claude Code's `TodoWrite` tool:

- A single **`TodoWrite`** tool takes the **complete updated todo list**:
  `todos: [{ content, status, activeForm }]`. Every call replaces the whole list.
- Each item has an imperative `content` (e.g. `"Run tests"`), a `status`
  (`pending` / `in_progress` / `completed`), and a present-continuous
  `activeForm` (e.g. `"Running tests"`).
- When every item is `completed` (including an empty list), the stored list is
  reset to empty while the result still reports the input list — just like
  Claude Code's `TodoWriteTool.call()`.
- The tool description/prompt, the result text, and the 10-turn todo reminder
  are aligned with Claude Code.
- State lives in memory for the session and is not persisted.

And you'll see a slim, live panel **above the editor** — always knowing what
the model is doing and what's left.

---

## 👀 What it looks like

> The widget above the editor mirrors Claude Code's `TaskListV2` styling:

```
◼ Fix authentication bug          ← in_progress (bold, icon accent-colored)
  Fixing authentication bug…      ← activeForm shown while in_progress
◻ Run tests                       ← pending
✔ Update README                   ← completed (dim + strikethrough, icon green)
 … +2 completed
```

- Icons follow Claude Code: `◼` in_progress, `◻` pending, `✔` completed.
- The visible row budget is dynamic: `rows <= 10 ? 0 : min(10, max(3, rows - 14))`.
- When the list overflows, recent completions (< 30s), `in_progress`, `pending`,
  and older completions are prioritized in that order; the hidden remainder
  collapses into a dim count summary.
- Empty state: the widget is hidden — nothing renders above the editor until
  you add a todo.

### Status lifecycle

| Status        | Meaning                                  |
| ------------- | ---------------------------------------- |
| `pending`     | Planned but not started yet              |
| `in_progress` | Currently being worked on (shown bold + `activeForm`) |
| `completed`   | Done; dim + strikethrough                |

There are no per-item actions. The model updates the list by calling
`TodoWrite` with the full updated array. Completed lists reset automatically.

---

## 📦 Installation

`pi-todo` is a [pi package](https://github.com/earendil-works/pi-coding-agent#pi-packages) and
installs straight from its git repository:

```bash
pi install git:https://github.com/wjchen-work/pi-todo.git
```

After install, enable it with `pi config` or explicitly in your project's `.pi/settings.json`.

---

## 🚀 Usage

Once installed, **you don't call any commands** — your model will use the
`TodoWrite` tool when multi-step work is on the table. Just talk to pi normally.

### Natural-language trigger

> **You**: Rewrite the README for this repo and add a few unit tests.
>
> **pi (internally)**:
>
> ```
> TodoWrite todos=[
>   {"content":"Rewrite README","status":"in_progress","activeForm":"Rewriting README"},
>   {"content":"Add unit tests","status":"pending","activeForm":"Adding unit tests"},
>   {"content":"Run npm run check","status":"pending","activeForm":"Running npm run check"}
> ]
> ... (work on README) ...
> TodoWrite todos=[
>   {"content":"Rewrite README","status":"completed","activeForm":"Rewriting README"},
>   {"content":"Add unit tests","status":"in_progress","activeForm":"Adding unit tests"},
>   {"content":"Run npm run check","status":"pending","activeForm":"Running npm run check"}
> ]
> ... (all completed) ...
> ```
>
> (The widget above the editor updates immediately — and the stored list resets
> automatically once every todo is completed.)

---

## 📁 Project layout

```
src/
├── types.ts    # TodoItem / TodoState / constants
├── schema.ts   # TypeBox parameter schema for the TodoWrite tool
├── prompt.ts   # Claude Code's TodoWrite prompt + description
├── store.ts    # In-memory store (replace-all + all-done reset)
├── reminder.ts # Todo-reminder turn counting and message text
├── tool.ts     # TodoWrite tool: execute + renderCall + renderResult
└── widget.ts   # TodoWidget: TUI component (TaskListV2-style)
index.ts        # Extension entry (lives at the project root): register widget + tool + reminder
```

---

## 🧑‍💻 Development

```bash
# Install dependencies
npm install

# Type-check + ESLint
npm run check

# Lint only
npm run lint
```

`npm run check` must pass before committing.

### Module boundaries

- `store.ts` and `widget.ts` don't depend on the pi API — easy to unit-test in isolation.
- `tool.ts` is the only place that hands a `TodoStore` to the `ExtensionAPI`.
- `index.ts` is just composition: build store → register widget → register tool → wire reminder.

---

## 📄 License

[MIT](./LICENSE) © [wjchen](https://github.com/wjchen-work)

---

## 🙏 Acknowledgements

- [pi coding agent](https://github.com/earendil-works/pi-coding-agent) — the minimal coding harness that made me want to write an extension.
- [@earendil-works/pi-tui](https://github.com/earendil-works/pi-tui) — the TUI library the widget is built on.
- [TypeBox](https://github.com/sinclairzx81/typebox) — schema and TS types from a single source of truth.

<div align="center">

**If this helped you, a ⭐ goes a long way!**

</div>
