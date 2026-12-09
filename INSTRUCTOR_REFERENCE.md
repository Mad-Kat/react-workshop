# Instructor Reference — Original Codebase Sources

This file maps each workshop exercise back to the real codebase file it was derived from. **Do not share this file with participants.**

---

## Exercise 01: Closures & Reference Equality

No codebase source — this is a foundational mental model exercise.

| Exercise               | Concept                                                                             | React Connection                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — Closures           | Functions capture variables; `var` vs `let` scoping; setTimeout snapshots           | Each render creates new `const` bindings. Closures (event handlers, effects) capture that render's values. `useRef` is the escape hatch for mutable `let` behavior. |
| B — Reference Equality | `===` compares references for objects/arrays/functions; primitives compare by value | React's dependency arrays use `Object.is()`. Inline objects/functions are new references every render → effects re-run, memo breaks.                                |

**Key pre-reading:** [A Complete Guide to useEffect — Dan Abramov](https://overreacted.io/a-complete-guide-to-useeffect/) — the "Each Render Has Its Own..." sections establish the closure mental model that underpins the entire workshop.

**Discussion points:**

- Why does React use `const` for state instead of `let`? (Immutability within a render prevents bugs)
- What happens if you put a `useRef` value in a dependency array? (It's always the same reference — the effect never re-runs from it)
- Why doesn't React do deep equality checks on deps? (Performance — deep comparison is O(n), reference check is O(1))

---

## Exercise 02: State Shape & Derived State

| Exercise                    | Anti-Pattern                                                    | Original File                                                                                               |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A — Weather Status Badge    | State mirroring prop via effect, setState during render         | `libraries/product-availability/src/availabilityLegacy.tsx` (lines 160–161, 181–199)                        |
| B — Notification Preference | State mirroring Relay data, optimistic update → `useOptimistic` | `libraries/product-updates-notifications/src/productDetailPage/useSubscribeToPriceChange.tsx` (lines 54–78) |

**Note:** Exercise includes `useRenderCount()` — participants can see the render count drop when they remove the effect and derive inline.

---

## Exercise 03: State as Snapshot & Key Trick

| Exercise                         | Anti-Pattern                           | Original File                                                                                   |
| -------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A1 — Font Size Picker            | Effect-based reset on prop change      | `domains/archived-orders/src/overview/datePicker.tsx`                                           |
| A2 — Font Size Picker, draft     | Same, but the state can't be deleted   | Variant of the same file, commit-on-blur instead of commit-on-keystroke                         |
| B — Notification Settings Dialog | Editable copy pattern with effect sync | `domains/cookie-compliance/src/settings/dialog/useCookieSettingsHelper.tsx` (lines 65, 186–188) |

Also referenced: `segments/carousel-solo-slide/src/carousel.tsx` (lines 31–49) — controlled/uncontrolled hybrid

**Note on A1 — expect this, don't correct it:** most participants fix A1 by deleting the `useEffect` _and_ the `useState`, binding the input to the prop. That is the better answer, not a shortcut: A1's state is redundant because every keystroke commits upward, and React's own ordering is derive/lift before `key`. Confirm it, then send them to A2. Note for the demo: A1's `key` solution loses input focus on _every keystroke_ (each keystroke commits a new `fontSize`, so the key changes and the input remounts), which makes it unusable for typing — drive it with the preset buttons only, and use that as the argument for why the deletion is the better fix here. A2 commits on blur instead, so the draft holds strings the prop cannot (`"1."`, `""`); the deletion route is closed and `key` is the fix. A2 also carries the point that a `key` must identify the _occasion to reset_ — keying on `selectedFontSize` only works because typing no longer changes it.

**Note:** Wrapper includes "Simulate external update" button so participants can see the effect-based reset wipe their edits (exercise) vs the key trick remounting cleanly (solution).

---

## Exercise 04: Refs — Non-rendering Values

| Exercise                   | Anti-Pattern                                                                                                                    | Original File                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A — Weather Station Poller | isFetching and timer IDs in state; callback identities cascade through the effect, so the interval is rebuilt twice per request | `domains/dutch-auction/src/auctionEvent/useAuctionStateUpdater.ts` (lines 63–101) |
| B — Debounced Search       | previousSearchTerm synced via effect (copies the _current_ term, so the label is wrong), timerId and searchCount in state       | Composite pattern from multiple files                                             |

Also referenced:

- `libraries/product-updates-notifications/src/productDetailPage/useSubscribeToPriceChange.tsx` (lines 58–73) — didRetryRef guard
- `domains/spending/src/spending.tsx` (lines 140–143) — refetchVariablesRef, hasRestoredPeriodId

**Note:** First exercise in the "problem + expected behaviour" format: the header states what is observably wrong and a `Done when:` list, no numbered steps, and code comments only state intent. Instruments: `renders` on both components, `requests sent` / `intervals started` from `api.ts` in the wrapper, "Take station offline" / "Restart station" to make the OFFLINE path deterministic, "Hide search" to check the unmount cleanup. The guide presents the ref route and names the alternatives as equally valid: everything effect-local for A, a `{ previous, current }` state object with a functional update for B. Reading a ref in JSX for the previous term is called out as the trap. `exercise.test.tsx` runs the two `Done when` lists in the browser (Vitest 5 browser mode, `preview` provider so it also works on StackBlitz): 5 of 9 fail on `exercise.tsx`, all 9 pass on `solution.tsx`. The solution block only runs once `solution.tsx` has been published.

---

## Exercise 05: What Effects Are Actually For

| Exercise                   | Classification              | Original File                                                                                           |
| -------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| A — totalRate derivation   | Should be inline derivation | `libraries/discussions/src/components/hooks/useDiscussionDetailPostData.tsx` (line 21)                  |
| B — analytics on confirm   | Should be in event handler  | `libraries/product-updates-notifications/src/productDetailPage/useSubscribeToPriceChange.tsx` (line 80) |
| C — occupancy subscription | Legitimate effect           | `domains/dutch-auction/src/auctionEvent/useAuctionStateUpdater.ts` (lines 103–119)                      |
| D — keyboard shortcut      | Legitimate effect           | `domains/dutch-auction/src/auctionEvent/useAuctionStateUpdater.ts` (lines 121–135)                      |

**Note:** Exercise includes `useRenderCount()` + fetch counter. The old Exercise 06 (Events vs Effects) was removed as redundant — Effect B here already teaches "this should be in an event handler." For advanced teams, mention the `pendingVariablesRef` pattern from `domains/spending/src/spending.tsx` during discussion.

---

## Exercise 06: Memoization Pitfalls

| Exercise                                   | Anti-Pattern                                                 | Original File                                                                               |
| ------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Problem 1 — cheap ternary in useMemo       | useMemo wrapping trivial if/else                             | `libraries/product-list/src/productListSerp.tsx` (lines 186–192)                            |
| Problem 2 — unstable dep in useMemo        | Inline function in useMemo deps                              | `segments/carousel-solo-slide/src/carousel.tsx` (lines 51–78)                               |
| Problem 3 — Boolean() in useMemo           | useMemo wrapping Boolean() cast                              | `domains/product-detail/src/blocks/blockStates/blockStatesContext.tsx` (lines 47–52, 70–75) |
| Problem 4 — useCallback with state dep     | useCallback that can be restructured to avoid the dependency | `domains/product-detail/src/blocks/lib/expandableContentWrapper.tsx` (lines 69–101)         |
| Problem 5 — React.memo with unstable props | React.memo defeated by inline object prop                    | Generic pattern (common in component libraries)                                             |

**Note:** Problem 5 (Part B) includes `useRenderCount()` on each `ItemCard`. Exercise: all 4 card counters increment every second. Solution: card counters stay at 1. This is the most visually dramatic exercise.

---

## Exercise 07: DOM Refs & the Safe Mutation Window

| Exercise                  | Pattern                                      | Original File                                                   |
| ------------------------- | -------------------------------------------- | --------------------------------------------------------------- |
| A — FancyInput            | ref as prop (React 19) + useImperativeHandle | `libraries/community-comment-form/src/communityCommentForm.tsx` |
| B — ScrollSafeInput       | Ref callback with cleanup return (React 19)  | `blocks/form/src/components/inputField/inputField.tsx`          |
| C — HintBubble (optional) | Measure before paint with useLayoutEffect    | Generic pattern (tooltip / popover placement)                   |

**Format:** Problem + `Done when:` list, like 04 and 06. A is build-from-scratch: the Focus and Clear buttons do nothing, and participants add the `ref` prop and `useImperativeHandle`. B and C are bugs to fix. `exercise.test.tsx` runs the lists in the browser: 8 of 10 fail on `exercise.tsx`, all 10 pass on `solution.tsx`. C is optional: skip it if time is short. A `useEffect` fix for C fails exactly one test, "never seen anywhere else".

**A:** Show the old `forwardRef` wrapper for context. It still works and the codebase uses it in many places, but React 19 doesn't need it and plans to deprecate it. New code should use ref-as-prop. Worth discussing: lifting the value into the form is the more "React" answer when the form needs the value. The handle is for things that aren't state (focus, scroll, media).

**B:** The editor's `<div>` only exists after clicking Edit, so the `[]` effect finds `null` and never attaches the listener. `[isEditing]` deps also pass the tests. The guide covers it as the fragile alternative, and the last `Done when` line rules it out. Demo in **Chrome**: as far as we know, other browsers may not change a focused number input on wheel, so the bug shows nothing there. React 19 nuance worth stating precisely: a ref callback is only spared the `null` call when it returns a cleanup function. Without one, React 19 still calls it with `null` on detach.

**C (optional):** The starting code reads `bubbleRef.current?.offsetHeight` during render, which is `null` on the bubble's first render, so the bubble covers the button. Expected route: `useEffect` + state → visible flash → `useLayoutEffect`. `HintBubble` busy-waits 150ms per render so the flash lasts long enough to see. The bubble is opened by **hover on purpose**: for discrete events (click, keydown) React flushes passive effects before paint, so a click-triggered version would not flash with `useEffect` and the demo would fall flat. The reading of `getBoundingClientRect()` in `onMouseEnter` is the "safe in event handlers" half of the mental model. To show the flip, scroll the buttons to the top of the window. The wrapper has a spacer for that.

---

## Exercise 08: Race Conditions & Cleanup

| Exercise                       | Pattern                                      | Original File                                                                        |
| ------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| A — Product Search             | Cleanup sets an `ignore` flag                | `domains/dutch-auction/src/auctionEvent/useAuctionStateUpdater.ts` (polling/cleanup) |
| B — Cancellable Product Search | Cleanup aborts the request (AbortController) | Same pattern, with signal support                                                    |

Also referenced: `libraries/cart/src/sidebar/lazy/shoppingCartSidebarContent.tsx` — Relay auto-management of race conditions

**Source mapping is thin:** `useAuctionStateUpdater` is a polling hook and is already the source for 04 A and 05 C. If a real search-as-you-type hook turns up in the codebase, it is the better anchor for this row.

**Format:** Problem + `Done when:` list, like 04, 06 and 07. Both parts are bugs to fix: `useProductSearch` and `useCancellableProductSearch` start out as the same naive effect with no cleanup. `api.ts` holds the fake search and the counters the wrapper shows (sent / answered / aborted). `exercise.test.tsx` runs the lists in the browser on fake timers: 10 of 12 fail on `exercise.tsx` (the plain "empty box" test in each part passes from the start), all 12 pass on `solution.tsx`.

**The race is deterministic on purpose.** Latency depends on query length: one letter 2s, two letters 1s, anything longer 300ms. Typing "shoes" in under ~1.7s always ends with the list showing "s", after showing "shoes" first, so the demo works on the first try. Tell people to type, not paste: a paste is one change and starts one search. "Searching..." is also wrong in the starting code: the answer for "sho" switches it off while "shoes" is still on its way.

**A:** Expected route is the ignore flag. A debounce alone is the tempting fix and fails two tests ("Searching...", and emptying the box mid-search); the guide's repro for why is "type s, pause, type hoes". Deriving `isLoading` from a stored `{ query, results }` (Exercise 02) also passes everything and is worth showing if someone finds it. With the ignore flag alone, A's counters still read 5 answered for "shoes": that's the bridge to B.

**B:** Same moment (cleanup), stronger action. Points to land: the `.catch` must swallow only `AbortError` and rethrow the rest; the abort also runs on unmount ("Hide search" in the wrapper). An ignore flag in B passes A's list but fails the two abort tests.

**Discussion:** Relay's `refetch()` returns a Disposable and disposes the previous one, which is this race being solved for you. React 19's `useDeferredValue(query, "")` (initial value) is a modern alternative to debouncing for search-as-you-type UIs, and combined with Suspense it avoids a spinner on the very first render. Exercise 10 picks this up.

---

## Exercise 09: Actions & the Action Prop

| Exercise        | Pattern                                                                     | Codebase Connection                                                                                                                |
| --------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| A — Todo List   | Form action + useActionState + useOptimistic                                | `libraries/product-updates-notifications/src/productDetailPage/useSubscribeToPriceChange.tsx` (manual optimistic mutation pattern) |
| B — Like Button | Action prop: the component owns transition, optimistic count and pending UI | `libraries/product-list/src/productListSerp.tsx` (useTransition for refetch)                                                       |

**Format:** Problem + `Done when:` list, like 04, 06, 07 and 08. Both parts are bugs to fix. A starts as a plain `onSubmit` that awaits the request: no feedback for 800ms, a double press adds the todo twice, and a failure is an unhandled rejection. B starts with a `LikeButton` that takes `onClick`, and a `Post` that only updates the count when the server answers. `api.ts` holds the fake server, the request counters and `failNextRequest()`: the wrapper's "Fail the next request" button makes the next request fail on demand, so the failure path can be shown and tested. Nothing fails at random. `exercise.test.tsx` runs the lists in the browser on fake timers: 7 of 9 fail on `exercise.tsx`, all 9 pass on `solution.tsx`.

**A:** Expected route is `useActionState` with the todos, the error and the text-to-restore in its state, `useOptimistic` for the saving todo, and `defaultValue={state.text}` so React's automatic form reset puts the failed text back. The guide opens with the pre-React-19 version (three `useState`s and a `finally`) as the road not taken. A controlled input with `useTransition` + `useOptimistic` also passes, as long as the updates after `await` are wrapped in `startTransition`. `useFormStatus` in a `SubmitButton` is in the guide as another road.

**B:** This is the action-prop lesson the exercise is named after: `LikeButton` takes `action`, runs it in its own `useTransition`, and owns the optimistic count and the "…". `Post` only says what liking means. The trap worth demoing: `setLikes(await likePost())` without `startTransition`. Click three times quickly and the count runs 45 → 46 → 47 → 45, because the optimistic likes are added on top of each confirmed total until the last transition is done. The "never runs ahead" test catches it. The React docs list this as a known limitation that AsyncContext will remove.

**Discussion:** where else the codebase would benefit from a component that takes an action prop (design-system buttons, toggles, steppers). A rejected action goes to the nearest error boundary, which leads into Exercise 11. Relay's `commitMutation` with `optimisticResponse` covers similar ground to `useOptimistic`.

External references:

- [Aurora Scharff — Action Props Pattern](https://aurorascharff.no/posts/building-design-components-with-action-props-using-async-react/)
- [Async React demo — React Conf 2025](https://github.com/rickhanlonii/async-react)
- [Async React Working Group](https://github.com/reactwg/async-react/discussions/2)

---

## Exercise 10: Suspense with use()

| Exercise                     | Pattern                                      | Original File                                        |
| ---------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Manual → Suspense conversion | use() + Suspense + ErrorBoundary composition | `segments/relay/src/data/lazyLoadQueryBoundary.tsx`  |
|                              | ClientSideRender                             | `blocks/client-side-render/src/clientSideRender.tsx` |
|                              | lazy() with preloading                       | `blocks/lazy/src/lazy.tsx`                           |

---

## Exercise 11: Error Boundaries

| Exercise                              | Pattern                          | Original File                                                          |
| ------------------------------------- | -------------------------------- | ---------------------------------------------------------------------- |
| Product detail with isolated sections | Symbol-based handler matching    | `segments/error-boundary/src/errorBoundary.tsx`                        |
|                                       | throwErrorHandler                | `libraries/product-list/src/productListSerp.tsx` (line 156)            |
|                                       | Dual context for block isolation | `domains/product-detail/src/blocks/blockStates/blockStatesContext.tsx` |
|                                       | useErrorHandler                  | `segments/error-boundary/src/useErrorHandler.ts`                       |

---

## Exercise 12: SSR & Hydration

| Exercise             | Pattern                                     | Original File                                        |
| -------------------- | ------------------------------------------- | ---------------------------------------------------- |
| A — ResponsiveLayout | useSyncExternalStore with getServerSnapshot | `blocks/client-side-render/src/clientSideRender.tsx` |
| B — ThemeSelector    | typeof window guard                         | `domains/spending/src/spending.tsx` (line 32)        |

Also referenced:

- `blocks/client-side-render/src/useIsHydrated.ts` — useIsHydrated pattern
- `segments/relay/src/data/lazyLoadQueryBoundary.tsx` — forceLoadingFallback prop

**Note:** Trimmed from 4 sub-exercises to 2. Post (Date.now mismatch) and AdaptiveCard (matchMedia) removed — they're variants of the same patterns. SSR issues can't be visually tested client-side; the exercise is conceptual.

**Discussion topics:** React Server Components, Streaming SSR, `<ViewTransition>` component.
