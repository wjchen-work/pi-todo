import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { TodoParams } from "./schema.js";
import type { TodoStore } from "./store.js";
import { DESCRIPTION, PROMPT } from "./prompt.js";
import { TODO_WRITE_TOOL_NAME } from "./reminder.js";

/**
 * Tool result text, matching Claude Code's
 * mapToolResultToToolResultBlockParam() base message. The
 * `verificationNudgeNeeded` branch is gated behind the ant-only
 * VERIFICATION_AGENT feature + GrowthBook flag in Claude Code and is
 * intentionally omitted.
 */
const RESULT_MESSAGE =
  "Todos have been modified successfully. Ensure that you continue to use the todo list to track your progress. Please proceed with the current tasks if applicable";

// ----------------------------------------------------------------------------
// Tool registration
// ----------------------------------------------------------------------------

export function registerTodoTool(pi: ExtensionAPI, store: TodoStore): void {
  pi.registerTool({
    name: TODO_WRITE_TOOL_NAME,
    label: "TodoWrite",
    // Claude Code sends the full PROMPT as the API tool description.
    description: PROMPT,
    promptSnippet: DESCRIPTION,
    parameters: TodoParams,

    async execute(_toolCallId, params) {
      const { oldTodos, newTodos } = store.write(params.todos);
      return {
        content: [{ type: "text", text: RESULT_MESSAGE }],
        details: { oldTodos, newTodos },
      };
    },

    renderCall(args, theme, context) {
      const text = (context.lastComponent as Text | undefined) ?? new Text("", 0, 0);
      const todos = args.todos ?? [];
      const count = todos.length;
      let content = theme.fg("toolTitle", theme.bold("TodoWrite ")) +
        theme.fg("muted", `${count} item${count === 1 ? "" : "s"}`);
      if (count > 0) {
        const first = todos[0]!;
        const preview = count === 1
          ? `"${first.content}"`
          : `"${first.content}"${theme.fg("dim", ` (+${count - 1} more)`)}`;
        content += ` ${theme.fg("dim", preview)}`;
      }
      text.setText(content);
      return text;
    },

    renderResult(result, _options, theme, context) {
      const text = (context.lastComponent as Text | undefined) ?? new Text("", 0, 0);
      const first = result.content[0];
      const msg = first?.type === "text" ? first.text : "";
      text.setText(theme.fg("success", "✓ ") + theme.fg("muted", msg));
      return text;
    },
  });
}
