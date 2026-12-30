import { StringEnum } from "@earendil-works/pi-ai";
import { Type, type Static } from "typebox";

/** Lifecycle state of one todo item. */
const TodoStatus = StringEnum(["pending", "in_progress", "completed"] as const);

/** One item of the todo list. */
const TodoItemSchema = Type.Object(
  {
    content: Type.String({
      description:
        "The imperative form describing what needs to be done (e.g., \"Run tests\", \"Build the project\")",
      minLength: 1,
    }),
    status: TodoStatus,
    activeForm: Type.String({
      description:
        "The present continuous form shown during execution (e.g., \"Running tests\", \"Building the project\")",
      minLength: 1,
    }),
  },
  { additionalProperties: false },
);

/** Parameters accepted by the `TodoWrite` tool. */
export const TodoParams = Type.Object(
  {
    todos: Type.Array(TodoItemSchema, {
      description: "The updated todo list",
    }),
  },
  { additionalProperties: false },
);

export type TodoInput = Static<typeof TodoParams>;
