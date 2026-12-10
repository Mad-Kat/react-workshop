import { useSyncExternalStore } from "react";
import { Post, TodoList } from "../../exercises/09-actions/exercise.tsx";
import {
  failNextRequest,
  getServerStats,
  subscribeToServerStats,
} from "../../exercises/09-actions/api.ts";

const hintStyle = { fontSize: 12, color: "#999" };

// Lives out here so it doesn't add renders to the components you're watching.
function ServerControls() {
  const stats = useSyncExternalStore(subscribeToServerStats, getServerStats);
  return (
    <p>
      Requests sent: <strong>{stats.sent}</strong> · failed: <strong>{stats.failed}</strong>{" "}
      <button onClick={failNextRequest} disabled={stats.failNext}>
        {stats.failNext ? "The next request will fail" : "Fail the next request"}
      </button>
    </p>
  );
}

export default function Wrapper() {
  return (
    <>
      <ServerControls />
      <h2>A: Todo List</h2>
      <p style={hintStyle}>
        Add a todo, then press Add twice quickly. Then fail the next request and add another one.
      </p>
      <TodoList />
      <h2>B: Like Button</h2>
      <p style={hintStyle}>
        Click Like a few times quickly. Then fail the next request and click once more.
      </p>
      <Post />
    </>
  );
}
