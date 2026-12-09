/**
 * Exercise 09: Actions & the Action Prop — SOLUTIONS
 * ====================================================
 */

import {
  type FunctionComponent,
  startTransition,
  useActionState,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { INITIAL_LIKES, type Todo, addTodo, likePost } from "./api";

// ---------------------------------------------------------------------------
// Solution A: Todo List
//
// The form gets an action instead of an onSubmit handler, and useActionState
// runs it. That gives three things for free: `isPending` while the action
// runs, a queue so a second submit waits for the first, and a state that is
// whatever the action returned last. That state holds everything the form
// shows afterwards: the todos, the error, and the text to put back in the box.
//
// The todo that is being saved isn't state at all. useOptimistic shows it on
// top of the real list while the action runs, and drops it when the action
// is done, whether it succeeded or not. By then the real list either has the
// todo or it doesn't.
//
// React resets the form when the action is done. The box comes back with its
// `defaultValue`, which is the text of a failed todo, or empty.
// ---------------------------------------------------------------------------

interface TodoFormState {
  todos: Todo[];
  error: string | null;
  text: string;
}

type ShownTodo = Todo & { saving?: boolean };

export const TodoList: FunctionComponent = () => {
  const [state, submitAction, isPending] = useActionState(
    async (previous: TodoFormState, formData: FormData): Promise<TodoFormState> => {
      const text = String(formData.get("text") ?? "").trim();
      if (!text) return previous;

      showSavingTodo({ id: "saving", text, saving: true });
      try {
        const todo = await addTodo(text);
        return { todos: [...previous.todos, todo], error: null, text: "" };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { ...previous, error: message, text };
      }
    },
    { todos: [], error: null, text: "" },
  );

  const [shownTodos, showSavingTodo] = useOptimistic<ShownTodo[], ShownTodo>(
    state.todos,
    (todos, savingTodo) => [...todos, savingTodo],
  );

  return (
    <div>
      <form action={submitAction}>
        <input name="text" defaultValue={state.text} placeholder="Add a todo..." />
        <button type="submit" disabled={isPending}>
          {isPending ? "Adding..." : "Add"}
        </button>
      </form>
      {state.error && <p style={{ color: "red" }}>{state.error}</p>}
      <ul>
        {shownTodos.map((todo) => (
          <li key={todo.id} style={{ opacity: todo.saving ? 0.5 : 1 }}>
            {todo.text}
            {todo.saving && " (saving...)"}
          </li>
        ))}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Solution B: Like Button
//
// LikeButton takes an `action` prop instead of an `onClick`, and owns
// everything that happens while it runs: the transition, the optimistic
// count, and the "…". Post only says what liking means: ask the server, and
// keep the total it answers with. Any page that renders a LikeButton gets the
// instant count and the pending state without writing any of it.
//
// The one thing Post has to get right is the state update after `await`. Code
// after an `await` is no longer inside the transition, so a plain
// setLikes(total) would commit right away while the optimistic likes are
// still added on top: click three times and the count runs past the total.
// Wrapped in startTransition, the update joins the running transition and
// lands together with the optimistic likes going away.
// ---------------------------------------------------------------------------

export const LikeButton: FunctionComponent<{
  count: number;
  action: () => Promise<void>;
}> = ({ count, action }) => {
  const [isPending, startLikeTransition] = useTransition();
  const [shownCount, addLike] = useOptimistic(count, (current, added: number) => current + added);

  return (
    <button
      onClick={() =>
        startLikeTransition(async () => {
          addLike(1);
          await action();
        })
      }
    >
      ♥ {shownCount}
      {isPending && " …"}
    </button>
  );
};

export const Post: FunctionComponent = () => {
  const [likes, setLikes] = useState(INITIAL_LIKES);
  const [likeFailed, setLikeFailed] = useState(false);

  const like = async () => {
    setLikeFailed(false);
    try {
      const total = await likePost();
      startTransition(() => setLikes(total));
    } catch {
      setLikeFailed(true);
    }
  };

  return (
    <article>
      <p>React 19 is out, and actions are the headline feature.</p>
      <LikeButton count={likes} action={like} />
      {likeFailed && <p style={{ color: "red" }}>Your like didn't go through.</p>}
    </article>
  );
};

/**
 * Key patterns:
 *
 * 1. useActionState: an action plus the state it returns, with isPending.
 *    Calls are queued, and each one gets the state the previous one returned.
 *    Can be passed straight to <form action>.
 *
 * 2. useOptimistic: a value that is shown while an action runs and dropped
 *    when it's done. Nothing to clean up on success or failure.
 *
 * 3. <form action={fn}>: runs fn in a transition with the form's FormData,
 *    no preventDefault, and resets the form's fields when fn is done.
 *    useFormStatus lets a button inside the form read its pending state.
 *
 * 4. The action prop: a component that takes an async function and runs it
 *    in its own transition owns the pending and optimistic UI for it. The
 *    caller wraps state updates that come after an `await` in startTransition.
 *
 * Real codebase references:
 *   - libraries/product-list/src/productListSerp.tsx: useTransition for refetch
 *   - libraries/product-updates-notifications/src/productDetailPage/useSubscribeToPriceChange.tsx:
 *     manual optimistic pattern replaced by useOptimistic
 */

// ---------------------------------------------------------------------------
// Key takeaway
//   An action is an async function React runs in a transition. Whoever runs
//   it gets the pending state and the optimistic UI for free; whoever passes
//   it in only says what should happen.
// ---------------------------------------------------------------------------
