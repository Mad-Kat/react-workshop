/**
 * Exercise 09 — the "Done when" lists as tests.
 *
 * `npm test` runs these in your browser against exercise.tsx. Once the
 * solution is released they run against solution.tsx too, so you can see what
 * green looks like. They check behaviour, not code: any fix that behaves
 * correctly passes. The constraints that are about code ("keeps no state for
 * saving", "knows nothing about posts") are up to you.
 */

import { act, type FunctionComponent } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { failNextRequest, getServerStats, resetServer } from "./api";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

type Exercise09 = typeof import("./exercise");
type Screen = Awaited<ReturnType<typeof render>>;

// exercise.tsx always; solution.tsx only once it has been released.
const targets: Record<string, () => Promise<Exercise09>> = {
  "exercise.tsx": () => import("./exercise"),
  ...Object.fromEntries(
    Object.values(import.meta.glob<Exercise09>("./solution.tsx")).map((load) => [
      "solution.tsx",
      load,
    ]),
  ),
};

/**
 * Advances the fake clock in steps, and after each step lets React finish
 * everything the timers caused. `onStep` sees the screen after each step,
 * which is everything you could have seen in real time.
 */
const advance = async (
  ms: number,
  { step = 100, onStep }: { step?: number; onStep?: () => void } = {},
) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    for (let elapsed = 0; elapsed < ms; elapsed += step) {
      await act(() => vi.advanceTimersByTimeAsync(Math.min(step, ms - elapsed)));
      onStep?.();
    }
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  }
};

const textOf = (screen: Screen) => screen.container.textContent ?? "";

for (const [target, load] of Object.entries(targets)) {
  describe(target, () => {
    let mod: Exercise09;
    beforeAll(async () => {
      mod = await load();
    });

    // Every request is a timer, so the clock is fake and `advance` is the only
    // way time passes. Nothing here waits in real time.
    beforeEach(() => {
      vi.useFakeTimers();
      resetServer();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    describe("A: Todo List", () => {
      const box = (screen: Screen) =>
        screen.getByPlaceholder("Add a todo...").element() as HTMLInputElement;
      const addButton = (screen: Screen) =>
        screen.container.querySelector('button[type="submit"]') as HTMLButtonElement;
      const items = (screen: Screen) =>
        [...screen.container.querySelectorAll("li")].map((li) => li.textContent?.trim());

      const type = (screen: Screen, text: string) => {
        const input = box(screen);
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        setValue.call(input, text);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };

      /** Types the text and presses Add, then lets 100ms pass. */
      const add = async (screen: Screen, text: string) => {
        type(screen, text);
        addButton(screen).click();
        await advance(100);
      };

      /** Longer than the server takes. */
      const settle = () => advance(1000);

      test('shows a new todo at once, marked "(saving...)", until it is confirmed', async () => {
        const screen = await render(<mod.TodoList />);

        await add(screen, "milk");
        expect(items(screen)).toEqual(["milk (saving...)"]);

        await settle();
        expect(items(screen)).toEqual(["milk"]);
      });

      test('says "Adding..." while saving, and can\'t be pressed again', async () => {
        const screen = await render(<mod.TodoList />);

        await add(screen, "milk");
        expect(addButton(screen).textContent).toBe("Adding...");
        addButton(screen).click();
        await settle();

        expect(getServerStats().sent).toBe(1);
        expect(items(screen)).toEqual(["milk"]);
        expect(addButton(screen).textContent).toBe("Add");
      });

      test("a failed todo disappears, the error shows, and the text is back in the box", async () => {
        const screen = await render(<mod.TodoList />);

        failNextRequest();
        await add(screen, "milk");
        expect(items(screen)).toEqual(["milk (saving...)"]);
        await settle();

        expect(items(screen)).toEqual([]);
        expect(textOf(screen)).toContain("Server error — please try again");
        expect(box(screen).value).toBe("milk");
      });

      test("once a todo has been added, the box is empty and the error is gone", async () => {
        const screen = await render(<mod.TodoList />);
        failNextRequest();
        await add(screen, "milk");
        await settle();

        await add(screen, "eggs");
        await settle();

        expect(items(screen)).toEqual(["eggs"]);
        expect(box(screen).value).toBe("");
        expect(textOf(screen)).not.toContain("Server error");
      });
    });

    describe("B: Like Button", () => {
      const likeButton = (screen: Screen) =>
        [...screen.container.querySelectorAll("button")].find((button) =>
          button.textContent?.includes("♥"),
        )!;
      const shownCount = (screen: Screen) =>
        Number(likeButton(screen).textContent?.match(/♥\s*(\d+)/)?.[1]);
      const isBusy = (screen: Screen) => likeButton(screen).textContent?.includes("…");

      /** Longer than the server takes. */
      const settle = () => advance(1000);

      test("a click shows the new count right away, and it stays", async () => {
        const screen = await render(<mod.Post />);

        likeButton(screen).click();
        await advance(100);
        expect(shownCount(screen)).toBe(43);

        await settle();
        expect(shownCount(screen)).toBe(43);
      });

      test("however fast you click, the count never runs ahead and ends on the total", async () => {
        const screen = await render(<mod.Post />);
        const seen: number[] = [];
        const record = () => seen.push(shownCount(screen));

        for (let click = 1; click <= 3; click++) {
          likeButton(screen).click();
          await advance(50, { step: 50, onStep: record });
        }
        await advance(1000, { step: 50, onStep: record });

        expect(Math.max(...seen), `counts shown: ${seen.join(", ")}`).toBeLessThanOrEqual(45);
        expect(shownCount(screen)).toBe(45);
      });

      test('shows "…" while a like is on its way', async () => {
        const screen = await render(<mod.Post />);
        expect(isBusy(screen)).toBe(false);

        likeButton(screen).click();
        await advance(100);
        expect(isBusy(screen)).toBe(true);

        await settle();
        expect(isBusy(screen)).toBe(false);
      });

      test("a failed like goes back, and the post says so", async () => {
        const screen = await render(<mod.Post />);

        failNextRequest();
        likeButton(screen).click();
        await advance(100);
        expect(shownCount(screen)).toBe(43);

        await settle();
        expect(shownCount(screen)).toBe(42);
        expect(textOf(screen)).toContain("Your like didn't go through.");
      });

      test("LikeButton runs the async function it gets as `action`", async () => {
        // exercise.tsx's LikeButton doesn't declare an `action` prop yet
        const LikeButton = mod.LikeButton as unknown as FunctionComponent<{
          count: number;
          action: () => Promise<void>;
        }>;
        const action = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
        const screen = await render(<LikeButton count={7} action={action} />);

        likeButton(screen).click();
        await advance(100);
        expect(action).toHaveBeenCalledTimes(1);
        expect(shownCount(screen)).toBe(8);
        expect(isBusy(screen)).toBe(true);

        // Nobody raised `count`, so once the action is done it shows 7 again
        await advance(300);
        expect(shownCount(screen)).toBe(7);
        expect(isBusy(screen)).toBe(false);
      });
    });
  });
}
