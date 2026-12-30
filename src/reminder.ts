import type { TodoItem } from "./types.js";

/** Tool name, matching Claude Code's TODO_WRITE_TOOL_NAME. */
export const TODO_WRITE_TOOL_NAME = "TodoWrite";

/** Marker opening every todo reminder message (for detection in transcripts). */
export const TODO_REMINDER_MARKER = "The TodoWrite tool hasn't been used recently.";

interface ContentBlockLike {
  type?: string;
  name?: string;
}

interface MessageLike {
  role?: string;
  content?: string | readonly ContentBlockLike[];
}

function contentBlocks(message: MessageLike): readonly ContentBlockLike[] | undefined {
  return Array.isArray(message.content) ? message.content : undefined;
}

/**
 * Mirrors Claude Code's isThinkingMessage(): assistant messages whose content
 * consists solely of thinking blocks are skipped when counting turns.
 */
export function isThinkingOnlyAssistantMessage(message: MessageLike): boolean {
  if (message.role !== "assistant") return false;
  const blocks = contentBlocks(message);
  if (!blocks) return false;
  return blocks.every((block) => block.type === "thinking");
}

/** True when an assistant message contains a TodoWrite tool call. */
export function hasTodoWriteToolCall(message: MessageLike): boolean {
  if (message.role !== "assistant") return false;
  const blocks = contentBlocks(message);
  if (!blocks) return false;
  return blocks.some(
    (block) => block.type === "toolCall" && block.name === TODO_WRITE_TOOL_NAME,
  );
}

/** True when a message is a todo reminder injected by this extension. */
export function isTodoReminderMessage(message: MessageLike): boolean {
  return typeof message.content === "string" && message.content.includes(TODO_REMINDER_MARKER);
}

/**
 * Mirrors Claude Code's getTodoReminderTurnCounts():
 * counts assistant (non-thinking) turns since the last TodoWrite tool_use and
 * since the last todo_reminder message.
 */
export function getTodoReminderTurnCounts(messages: readonly MessageLike[]): {
  turnsSinceLastTodoWrite: number;
  turnsSinceLastReminder: number;
} {
  let lastTodoWriteIndex = -1;
  let lastReminderIndex = -1;
  let assistantTurnsSinceWrite = 0;
  let assistantTurnsSinceReminder = 0;

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (!message) continue;

    if (message.role === "assistant") {
      if (isThinkingOnlyAssistantMessage(message)) {
        continue;
      }

      // Check for TodoWrite usage BEFORE incrementing the counter (the
      // TodoWrite message itself is not "1 turn since write").
      if (lastTodoWriteIndex === -1 && hasTodoWriteToolCall(message)) {
        lastTodoWriteIndex = i;
      }

      if (lastTodoWriteIndex === -1) assistantTurnsSinceWrite++;
      if (lastReminderIndex === -1) assistantTurnsSinceReminder++;
    } else if (lastReminderIndex === -1 && isTodoReminderMessage(message)) {
      lastReminderIndex = i;
    }

    if (lastTodoWriteIndex !== -1 && lastReminderIndex !== -1) {
      break;
    }
  }

  return {
    turnsSinceLastTodoWrite: assistantTurnsSinceWrite,
    turnsSinceLastReminder: assistantTurnsSinceReminder,
  };
}

/**
 * Build the reminder text, mirroring Claude Code's `todo_reminder` attachment
 * rendering in messages.ts.
 */
export function buildTodoReminderText(todos: readonly TodoItem[]): string {
  const todoItems = todos
    .map((todo, index) => `${index + 1}. [${todo.status}] ${todo.content}`)
    .join("\n");

  let message = `${TODO_REMINDER_MARKER} If you're working on tasks that would benefit from tracking progress, consider using the TodoWrite tool to track progress. Also consider cleaning up the todo list if it has become stale and no longer matches what you are working on. It is just a gentle reminder - ignore if not applicable. Make sure that you NEVER mention this reminder to the user\n`;
  if (todoItems.length > 0) {
    message += `\n\nHere are the existing contents of your todo list:\n\n[${todoItems}]`;
  }
  return message;
}

/** Wrap content in `<system-reminder>` tags (Claude Code's wrapInSystemReminder). */
export function wrapInSystemReminder(content: string): string {
  return `<system-reminder>\n${content}\n</system-reminder>`;
}
