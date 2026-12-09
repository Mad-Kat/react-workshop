# Exercise 09: Way to get to the solution

The exercise only told you what the fixed version has to do, and `npm test` checks exactly that list. This is one way there, with the forks along the road where a different choice is just as good.

---

## Exercise A: Todo List

### Step 1: The road you're not taking

Before React 19, you would have fixed this with more state:

```tsx
const [isPending, setIsPending] = useState(false);
const [error, setError] = useState<string | null>(null);
const [savingTodo, setSavingTodo] = useState<Todo | null>(null);

const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  if (!text.trim() || isPending) return;

  setIsPending(true);
  setError(null);
  setSavingTodo({ id: "saving", text });
  setText("");
  try {
    const todo = await addTodo(text);
    setTodos((todos) => [...todos, todo]);
  } catch (error) {
    setError(error.message);
    setText(text);
  } finally {
    setSavingTodo(null);
    setIsPending(false);
  }
};
```

It works. But three of those state variables only exist because the work is async, and every one of them has to be switched back on every path out of the function. Forget the `finally` and the button stays on "Adding..." forever. That's the ceremony the last line of "Done when" rules out.

### Step 2: Let the form run an action

A `<form>` takes a function as its `action`. React then does the submit handling for you: no `preventDefault`, the fields arrive as `FormData`, the function runs in a transition, and when it's done React resets the form's fields.

`useActionState` wraps such a function and gives you three things back:

```tsx
const [state, submitAction, isPending] = useActionState(
  async (previous: TodoFormState, formData: FormData) => {
    const text = String(formData.get("text") ?? "").trim();
    if (!text) return previous;

    try {
      const todo = await addTodo(text);
      return { todos: [...previous.todos, todo], error: null, text: "" };
    } catch (error) {
      return { ...previous, error: error.message, text };
    }
  },
  { todos: [], error: null, text: "" },
);

<form action={submitAction}>
```

- `state` is whatever the action returned last, so the todos and the error live there. No `setError`, no `setTodos`.
- `isPending` is true while the action runs, and turns false on every path out of it. No `finally`.
- Calls are queued: a second submit waits for the first. With the button disabled while `isPending` there is no second submit anyway.

### Step 3: Show the todo before the server has it

The todo that's being saved isn't state: it should exist for exactly as long as the action runs. That's `useOptimistic`:

```tsx
const [shownTodos, showSavingTodo] = useOptimistic(state.todos, (todos, savingTodo: ShownTodo) => [
  ...todos,
  savingTodo,
]);
```

Call `showSavingTodo(...)` at the start of the action, and render `shownTodos` instead of `state.todos`. While the action runs, the list has the extra todo. When it's done, React throws the optimistic value away and shows `state.todos` again, which either has the real todo or doesn't. Nothing to clean up on either path.

Note the order: `useOptimistic` needs `state.todos`, so it comes after `useActionState`, but the action calls `showSavingTodo`. That's fine: the action only runs on submit, long after both hooks have run.

### Step 4: Put the text back after a failure

React resets the form when the action is done, success or not. Resetting sets every field back to its `defaultValue`. So make the `defaultValue` what the box should show next: the text of a failed todo, or nothing.

```tsx
<input name="text" defaultValue={state.text} placeholder="Add a todo..." />
```

The action returns `text` on failure and `""` on success, React renders that, and the reset fills the box with it.

### Another road: keep the controlled input

You can also keep `value` and `onSubmit`, and run the work in `startTransition` from `useTransition`, with `useOptimistic` for the saving todo. That passes the tests too. It brings back one rule you have to know, explained in Exercise B, step 3: any state update after an `await` has to be wrapped in `startTransition` again.

### Another road: a submit button that knows

`useFormStatus()` from `react-dom` tells a component whether the `<form>` around it is submitting. A design-system `SubmitButton` can use it to disable itself and show a spinner, without anybody passing it `isPending`:

```tsx
const SubmitButton = ({ children }) => {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? "Adding..." : children}
    </button>
  );
};
```

It has to be rendered _inside_ the `<form>`, not by the component that renders the `<form>`.

### Verify

Add a todo: it's there at once, at half opacity, and loses the "(saving...)" when the server answers. Press Add twice quickly: one todo, and the counter says one request. Fail the next request and add one: it disappears, the error shows, and the text is back in the box.

---

## Exercise B: Like Button

### Step 1: Whose job is the waiting?

Every page that shows a `LikeButton` wants the same thing: the count goes up at once, something shows the like is on its way, and the count goes back if it fails. What differs from page to page is only _what_ liking means: which post, which mutation.

So split it there. The page hands `LikeButton` an async function, and `LikeButton` runs it and handles the waiting. That's the action prop: a prop like `onClick`, except it's async and the component treats it as an action.

```tsx
export const LikeButton = ({ count, action }: { count: number; action: () => Promise<void> }) => {
  const [isPending, startTransition] = useTransition();
  const [shownCount, addLike] = useOptimistic(count, (current, added: number) => current + added);

  return (
    <button
      onClick={() =>
        startTransition(async () => {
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
```

`startTransition` with an async function is the same thing a form action is: React knows the transition is running until the function's promise settles. `isPending` covers that time, and the optimistic likes last exactly that long.

### Step 2: What's left for Post

Saying what liking means, and keeping the confirmed total:

```tsx
const like = async () => {
  setLikeFailed(false);
  try {
    const total = await likePost();
    startTransition(() => setLikes(total));
  } catch {
    setLikeFailed(true);
  }
};

<LikeButton count={likes} action={like} />;
```

No pending state, no optimistic count, nothing to undo on failure.

### Step 3: Why the `startTransition` around `setLikes`?

Try it without:

```tsx
setLikes(await likePost());
```

Click once and it looks fine. Click three times quickly and watch the count: 43, 44, 45, then 46, 47, and back to 45.

Code after an `await` isn't inside the transition anymore: React can't see across the `await`, so `setLikes` is a normal update and is rendered right away. But the three optimistic likes are still there until the transitions are done, and they are added on top of the new total. First answer: 43 + 3 = 46. Second answer: 44 + 3 = 47. Only when the last transition is done do the optimistic likes go away.

`startTransition(() => setLikes(total))` makes the update part of the running transition again, so it's shown together with the optimistic likes going away. This is in the React docs as a known limitation, and React plans to remove the need for it. Until then: in an async action, every state update after an `await` goes in `startTransition`.

Exercise A didn't need this, because there the new list is the action's return value, not a state update after an `await`.

### Step 4: What if the action fails?

If `action()` rejects, the transition rejects, and React hands the error to the nearest error boundary, which is Exercise 11. Here `Post` catches it, because Post knows what a failed like means and what to tell the user. `LikeButton` doesn't need to do anything: the optimistic like goes away with the transition either way.

### Verify

Click Like: the count goes up at once with "…", and the "…" goes away when the server answers. Click three times quickly: 45, and never more on the way. Fail the next request and click: 43, then back to 42 and the message.

---

## Key reading

- [useActionState](https://react.dev/reference/react/useActionState)
- [useOptimistic](https://react.dev/reference/react/useOptimistic)
- [useTransition: Exposing action prop from components](https://react.dev/reference/react/useTransition#exposing-action-props-from-components)
- [useTransition: React doesn't treat my state update after await as a Transition](https://react.dev/reference/react/useTransition#react-doesnt-treat-my-state-update-after-await-as-a-transition)
- [Aurora Scharff: Building design components with action props](https://aurorascharff.no/posts/building-design-components-with-action-props-using-async-react/)
