/**
 * pi-todo Extension
 *
 * Mirrors Claude Code's TodoWrite mechanism:
 * - A single `TodoWrite` tool whose input is the complete updated todo list
 *   (`todos: [{ content, status, activeForm }]`). Each call replaces the whole
 *   list; when every item is `completed` (including an empty list), the stored
 *   list is reset to empty while the result still reports the input list.
 * - The tool result text, description/prompt and the 10-turn todo reminder
 *   follow Claude Code's TodoWriteTool / todo_reminder attachment.
 * - A widget above the editor renders the list in Claude Code's TaskListV2
 *   style: status icons, dynamic row budget, recent-completion TTL and a
 *   hidden-items summary.
 *
 * State lives in memory for the lifetime of one extension instance / session
 * and is intentionally not persisted.
 *
 * Module layout:
 * - `types.ts`    — shared interfaces and constants
 * - `schema.ts`   — TypeBox schema for the `TodoWrite` tool parameters
 * - `prompt.ts`   — Claude Code's TodoWrite prompt + description
 * - `store.ts`    — in-memory state container
 * - `widget.ts`   — TUI widget rendering the current list
 * - `reminder.ts` — todo-reminder turn counting and message text
 * - `tool.ts`     — `TodoWrite` tool definition (handlers + render callbacks)
 * - `index.ts`    — extension entry point (this file)
 *
 * Note: this entry file lives at the project root; sibling modules are
 * imported from `./src/...`.
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { TodoWidget } from "./src/widget.js";
import { createStore } from "./src/store.js";
import { registerTodoTool } from "./src/tool.js";
import { TODO_REMINDER_CONFIG } from "./src/types.js";
import {
  buildTodoReminderText,
  getTodoReminderTurnCounts,
  isThinkingOnlyAssistantMessage,
  wrapInSystemReminder,
} from "./src/reminder.js";

export default function (pi: ExtensionAPI) {
  // Single source of truth, scoped to this extension instance (a new factory
  // call is made for each session).
  const store = createStore();
  // Assistant turns since the last todo reminder was injected.
  let turnsSinceLastReminder = 0;

  function syncWidget(ctx: ExtensionContext): void {
    if (!ctx.hasUI) return;
    ctx.ui.setWidget(
      "pi-todo",
      (tui, theme) => new TodoWidget(() => store.state, theme, tui),
      { placement: "aboveEditor" },
    );
  }

  pi.on("session_start", async (_event, ctx) => {
    turnsSinceLastReminder = 0;
    syncWidget(ctx);
  });

  pi.on("message_end", async (event) => {
    const message = event.message;
    if (message.role !== "assistant") return;
    if (isThinkingOnlyAssistantMessage(message)) return;
    turnsSinceLastReminder++;
  });

  pi.on("context", async (event) => {
    const { turnsSinceLastTodoWrite } = getTodoReminderTurnCounts(event.messages);
    if (
      turnsSinceLastTodoWrite >= TODO_REMINDER_CONFIG.TURNS_SINCE_WRITE &&
      turnsSinceLastReminder >= TODO_REMINDER_CONFIG.TURNS_BETWEEN_REMINDERS
    ) {
      turnsSinceLastReminder = 0;
      return {
        messages: [
          ...event.messages,
          {
            role: "user" as const,
            content: wrapInSystemReminder(buildTodoReminderText(store.state.todos)),
            timestamp: Date.now(),
          },
        ],
      };
    }
    return undefined;
  });

  registerTodoTool(pi, store);
}
