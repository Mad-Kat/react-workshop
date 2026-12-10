export interface Todo {
  id: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Fake backend. Adding a todo takes 800ms, liking the post 600ms. The server
// counts the likes and answers a like with the new total. Nothing fails
// unless you ask for it: after `failNextRequest()`, the next request fails.
// ---------------------------------------------------------------------------

export const INITIAL_LIKES = 42;

let likes = INITIAL_LIKES;
let nextTodoId = 1;

const respond = <T>(latencyMs: number, answer: () => T): Promise<T> =>
  new Promise((resolve, reject) => {
    const fails = stats.failNext;
    updateStats({ sent: stats.sent + 1, failNext: false });

    setTimeout(() => {
      if (fails) {
        updateStats({ failed: stats.failed + 1 });
        reject(new Error("Server error — please try again"));
      } else {
        resolve(answer());
      }
    }, latencyMs);
  });

export const addTodo = (text: string): Promise<Todo> =>
  respond(800, () => ({ id: `todo-${nextTodoId++}`, text }));

export const likePost = (): Promise<number> => respond(600, () => ++likes);

// ---------------------------------------------------------------------------
// Instruments. The wrapper shows these next to the exercise; they are not
// part of it.
// ---------------------------------------------------------------------------

export interface ServerStats {
  sent: number;
  failed: number;
  failNext: boolean;
}

const initialStats: ServerStats = { sent: 0, failed: 0, failNext: false };
let stats = initialStats;
const statsListeners = new Set<() => void>();

const updateStats = (patch: Partial<ServerStats>) => {
  stats = { ...stats, ...patch };
  statsListeners.forEach((listener) => listener());
};

export const failNextRequest = () => updateStats({ failNext: true });

/** Used by the tests: forget every todo and like, and the counters. */
export const resetServer = () => {
  likes = INITIAL_LIKES;
  nextTodoId = 1;
  updateStats(initialStats);
};

export const getServerStats = () => stats;
export const subscribeToServerStats = (listener: () => void) => {
  statsListeners.add(listener);
  return () => {
    statsListeners.delete(listener);
  };
};
