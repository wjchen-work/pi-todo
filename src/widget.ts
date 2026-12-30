import { Text, type Component, type TUI } from "@earendil-works/pi-tui";
import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";
import type { TodoItem, TodoState, TodoStatus } from "./types.js";
import { RECENT_COMPLETED_TTL_MS } from "./types.js";

/**
 * Status icons, mirroring Claude Code's TaskListV2 (figures.tick /
 * figures.squareSmallFilled / figures.squareSmall).
 */
const ICON: Record<TodoStatus, string> = {
  completed: "✔",
  in_progress: "◼",
  pending: "◻",
};

/**
 * Per-status icon color, mirroring TaskListV2's getTaskIcon:
 * - completed   → success
 * - in_progress → claude (mapped to pi's accent token)
 * - pending     → default terminal color
 */
const ICON_COLOR: Partial<Record<TodoStatus, ThemeColor>> = {
  completed: "success",
  in_progress: "accent",
};

/** Ellipsis used after the in-progress activeForm line (figures.ellipsis). */
const ELLIPSIS = "…";

/**
 * Dynamic row budget, mirroring TaskListV2:
 * `rows <= 10 ? 0 : Math.min(10, Math.max(3, rows - 14))`.
 */
export function getMaxDisplay(rows: number): number {
  return rows <= 10 ? 0 : Math.min(10, Math.max(3, rows - 14));
}

/**
 * Reads state via a getter on every render so the widget always reflects
 * the current in-memory state without explicit invalidation.
 *
 * Rendering mirrors Claude Code's TaskListV2 layout, adapted to TodoWrite's
 * `content` / `status` / `activeForm` items:
 * - icon colored per status; content bold when in_progress, dim +
 *   strikethrough when completed
 * - in_progress items additionally show their `activeForm` as a dim second
 *   line (like TaskListV2's activity line)
 * - when the list exceeds `maxDisplay`, recent completions (< 30s),
 *   in_progress, pending, and older completions are prioritized in that
 *   order; hidden remainders collapse into a dim count summary
 */
export class TodoWidget implements Component {
  private readonly text: Text;
  private readonly completionTimestamps = new Map<string, number>();
  private previousCompleted: Set<string> | null = null;
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly getState: () => TodoState,
    private readonly theme: Theme,
    private readonly tui?: TUI,
  ) {
    this.text = new Text("", 0, 0);
  }

  invalidate(): void {
    this.text.invalidate();
  }

  dispose(): void {
    this.clearExpiryTimer();
  }

  render(width: number): string[] {
    const { todos } = this.getState();
    this.syncCompletionTimestamps(todos);

    if (todos.length === 0) {
      return [];
    }

    const rows = this.tui?.terminal.rows ?? 24;
    const lines = this.renderList(todos, getMaxDisplay(rows));
    if (lines.length === 0) {
      return [];
    }

    this.text.setText(lines.join("\n"));
    return this.text.render(width);
  }

  private renderList(todos: readonly TodoItem[], maxDisplay: number): string[] {
    const now = Date.now();
    const needsTruncation = todos.length > maxDisplay;

    let visible: readonly TodoItem[];
    let hidden: readonly TodoItem[];

    if (needsTruncation) {
      interface Entry {
        todo: TodoItem;
        index: number;
      }
      const recentCompleted: Entry[] = [];
      const olderCompleted: Entry[] = [];
      const inProgress: Entry[] = [];
      const pending: Entry[] = [];

      todos.forEach((todo, index) => {
        const entry: Entry = { todo, index };
        if (todo.status === "completed") {
          const ts = this.completionTimestamps.get(todo.content);
          if (ts !== undefined && now - ts < RECENT_COMPLETED_TTL_MS) {
            recentCompleted.push(entry);
          } else {
            olderCompleted.push(entry);
          }
        } else if (todo.status === "in_progress") {
          inProgress.push(entry);
        } else {
          pending.push(entry);
        }
      });

      const prioritized = [
        ...recentCompleted,
        ...inProgress,
        ...pending,
        ...olderCompleted,
      ];
      visible = prioritized.slice(0, maxDisplay).map((e) => e.todo);
      hidden = prioritized.slice(maxDisplay).map((e) => e.todo);
    } else {
      visible = todos;
      hidden = [];
    }

    const lines: string[] = visible.map((todo) => formatTodoLine(this.theme, todo));

    if (hidden.length > 0) {
      const parts: string[] = [];
      const hiddenInProgress = hidden.filter((t) => t.status === "in_progress").length;
      const hiddenPending = hidden.filter((t) => t.status === "pending").length;
      const hiddenCompleted = hidden.filter((t) => t.status === "completed").length;
      if (hiddenInProgress > 0) parts.push(`${hiddenInProgress} in progress`);
      if (hiddenPending > 0) parts.push(`${hiddenPending} pending`);
      if (hiddenCompleted > 0) parts.push(`${hiddenCompleted} completed`);
      const hiddenSummary = ` … +${parts.join(", ")}`;
      if (maxDisplay > 0) {
        lines.push(this.theme.fg("dim", hiddenSummary));
      }
    }

    return lines;
  }

  /**
   * Track when each completed item became completed (keyed by `content`,
   * the stable identity available on TodoWrite items). Mirrors
   * TaskListV2's completionTimestampsRef logic: items already completed when
   * the widget first sees them get no timestamp.
   */
  private syncCompletionTimestamps(todos: readonly TodoItem[]): void {
    const currentCompleted = new Set(
      todos.filter((t) => t.status === "completed").map((t) => t.content),
    );

    if (this.previousCompleted === null) {
      this.previousCompleted = currentCompleted;
      this.clearExpiryTimer();
      return;
    }

    const now = Date.now();
    for (const content of currentCompleted) {
      if (!this.previousCompleted.has(content)) {
        this.completionTimestamps.set(content, now);
      }
    }
    for (const content of [...this.completionTimestamps.keys()]) {
      if (!currentCompleted.has(content)) {
        this.completionTimestamps.delete(content);
      }
    }
    this.previousCompleted = currentCompleted;
    this.scheduleExpiry();
  }

  /** Schedule a re-render when the earliest recent completion expires. */
  private scheduleExpiry(): void {
    this.clearExpiryTimer();
    const now = Date.now();
    let earliestExpiry = Infinity;
    for (const ts of this.completionTimestamps.values()) {
      const expiry = ts + RECENT_COMPLETED_TTL_MS;
      if (expiry > now && expiry < earliestExpiry) {
        earliestExpiry = expiry;
      }
    }
    if (earliestExpiry === Infinity) {
      return;
    }
    this.expiryTimer = setTimeout(() => {
      this.expiryTimer = null;
      this.tui?.requestRender();
    }, earliestExpiry - now);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}

/** Render a single todo item (content line + optional activeForm line). */
function formatTodoLine(theme: Theme, todo: TodoItem): string {
  const color = ICON_COLOR[todo.status];
  const icon = color ? theme.fg(color, ICON[todo.status]) : ICON[todo.status];

  let content = todo.content;
  if (todo.status === "completed") {
    content = theme.fg("dim", theme.strikethrough(content));
  } else if (todo.status === "in_progress") {
    content = theme.bold(content);
  }

  let line = `${icon} ${content}`;
  if (todo.status === "in_progress") {
    line += `\n  ${theme.fg("dim", `${todo.activeForm}${ELLIPSIS}`)}`;
  }
  return line;
}
