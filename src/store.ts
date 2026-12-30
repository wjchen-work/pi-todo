import type { TodoItem, TodoState } from "./types.js";

/** Result of replacing the todo list (mirrors TodoWriteTool's output data). */
export interface TodoWriteResult {
  /** The todo list before the update. */
  oldTodos: TodoItem[];
  /** The todo list passed to the update (before the all-done reset). */
  newTodos: TodoItem[];
}

export interface TodoStore {
  /** Live state. Reads always return the latest snapshot. */
  readonly state: TodoState;
  /**
   * Replace the whole todo list. Mirrors TodoWriteTool.call():
   * when every item is `completed` (including an empty list), the stored list
   * is reset to empty while the result still reports the input list.
   */
  write(todos: readonly TodoItem[]): TodoWriteResult;
  /** Reset the stored list to empty. */
  clear(): void;
}

function cloneItem(item: TodoItem): TodoItem {
  return {
    content: item.content,
    status: item.status,
    activeForm: item.activeForm,
  };
}

export function createStore(): TodoStore {
  const state: TodoState = { todos: [] };

  return {
    get state() { return state; },
    write(todos) {
      const oldTodos = state.todos.map(cloneItem);
      const newTodos = todos.map(cloneItem);
      const allDone = newTodos.every((t) => t.status === "completed");
      state.todos = allDone ? [] : newTodos;
      return { oldTodos, newTodos };
    },
    clear() {
      state.todos = [];
    },
  };
}
