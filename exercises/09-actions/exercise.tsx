/**
 * Exercise 09: Actions & the Action Prop
 * ========================================
 *
 * Mental model: Components own the transition, the optimistic state, and
 * the pending UI.
 *
 * Key reading:
 *   - https://react.dev/reference/react/useActionState
 *   - https://react.dev/reference/react/useOptimistic
 *   - https://react.dev/reference/react/useTransition#exposing-action-props-from-components
 *
 * `npm test` runs the "Done when" lists below in your browser.
 */

import type { FormEvent, FunctionComponent } from "react";
import { useState } from "react";
import { INITIAL_LIKES, type Todo, addTodo, likePost } from "./api";

// ---------------------------------------------------------------------------
// Exercise A: Todo List
//
// `TodoList` saves each new todo with `addTodo`, which takes 800ms. The
// wrapper's "Fail the next request" button makes the next request fail.
//
// Add a todo: nothing happens until the server answers. Press Add twice
// quickly: the todo is added twice. Fail the next request and add one:
// nothing tells you, the error only shows up in the console.
//
// Done when:
//   - a new todo shows up the moment you press Add, marked "(saving...)",
//     until the server has confirmed it
//   - while it's saving, the button says "Adding..." and can't be pressed
//   - if the server fails, the todo disappears again, the error shows under
//     the form, and what you typed is back in the box
//   - once a todo has been added, the box is empty and the error is gone
//   - TodoList keeps no state of its own for "saving" or for the todo that
//     is being saved
//
// The usual fix is more state: an isPending flag, the todo being saved, and
// a try/catch/finally that switches them back on every path out. That's the
// version the last line rules out: React 19 has hooks for exactly these jobs
// (see the key reading).
// ---------------------------------------------------------------------------

export const TodoList: FunctionComponent = () => {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim()) return;

    const todo = await addTodo(text.trim());
    setTodos((todos) => [...todos, todo]);
    setText("");
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a todo..."
        />
        <button type="submit">Add</button>
      </form>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>{todo.text}</li>
        ))}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Exercise B: Like Button
//
// `LikeButton` is a design-system component: it shows a count and reports
// clicks. `Post` uses it and saves each like with `likePost`, which takes
// 600ms. The server counts the likes and answers with the new total.
//
// Click Like: the count only changes when the server answers, so the button
// feels dead for half a second. Fail the next request and click: the like is
// lost, and the post doesn't say so.
//
// LikeButton is used all over the site. The instant count and the pending
// state belong in LikeButton, so every page that uses it gets them, and not
// in Post.
//
// Done when:
//   - a click shows the new count right away, and the count stays once the
//     server has confirmed it
//   - however fast you click, the count never shows more likes than you
//     gave, and it ends on the server's total
//   - while a like is on its way, the count is followed by "…"
//   - a failed like goes back to the count before it, and the post says
//     "Your like didn't go through."
//   - LikeButton takes the count and an `action` prop: an async function it
//     runs on click. It knows nothing about posts or servers. Post keeps no
//     state for pending or unconfirmed likes
// ---------------------------------------------------------------------------

export const LikeButton: FunctionComponent<{
  count: number;
  onClick: () => void;
}> = ({ count, onClick }) => <button onClick={onClick}>♥ {count}</button>;

export const Post: FunctionComponent = () => {
  const [likes, setLikes] = useState(INITIAL_LIKES);

  return (
    <article>
      <p>React 19 is out, and actions are the headline feature.</p>
      <LikeButton
        count={likes}
        onClick={async () => {
          setLikes(await likePost());
        }}
      />
    </article>
  );
};
