/** Lifecycle state of a todo item (mirrors Claude Code's TodoStatusSchema). */
export type TodoStatus = "pending" | "in_progress" | "completed";

/**
 * Single todo item (mirrors Claude Code's TodoItemSchema).
 *
 * - `content`:     imperative form describing what needs to be done
 *                  (e.g. "Run tests")
 * - `status`:      lifecycle state
 * - `activeForm`:  present continuous form shown while executing
 *                  (e.g. "Running tests")
 */
export interface TodoItem {
  content: string;
  status: TodoStatus;
  activeForm: string;
}

/** In-memory todo state for the current session (Claude Code's AppState.todos). */
export interface TodoState {
  todos: TodoItem[];
}

/** How long a completed item counts as "recently completed" in the widget. */
export const RECENT_COMPLETED_TTL_MS = 30_000;

/** Todo-reminder cadence (mirrors Claude Code's TODO_REMINDER_CONFIG). */
export const TODO_REMINDER_CONFIG = {
  TURNS_SINCE_WRITE: 10,
  TURNS_BETWEEN_REMINDERS: 10,
} as const;
