import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Portrait } from "../components/Portrait";
import { formatWhen } from "../lib/format";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Chats() {
  const { threads, refresh } = useApp();
  useTitle("Chats");

  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 8000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const ordered = [...threads].sort((a, b) => {
    const aAt = a.closed?.at ?? a.messages[a.messages.length - 1]?.at ?? 0;
    const bAt = b.closed?.at ?? b.messages[b.messages.length - 1]?.at ?? 0;
    return bAt - aAt;
  });

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="top-title">Chats</h1>
      </header>
      <div className="scroll list-page">
        <p className="demo-note">Messages refresh every few seconds. A quiet chat asks the person who hasn’t replied.</p>
        {ordered.length === 0 && (
          <div className="empty">
            <h2>No chats yet</h2>
            <p>When you match with someone, the conversation will land here.</p>
          </div>
        )}
        <ul className="people">
          {ordered.map((thread) => {
            const last = thread.messages[thread.messages.length - 1];
            const when = thread.closed?.at ?? last?.at;
            const preview = thread.closed?.text ?? (thread.nudge ? "Still keen, or not feeling it?" : last?.text ?? "Say hello");
            return (
              <li key={thread.id}>
                <Link to={`/chats/${thread.id}`} className="person">
                  <span className="avatar">
                    <Portrait profile={thread.profile} />
                  </span>
                  <span className="person-copy">
                    <span className="person-line">
                      <strong>{thread.profile.name}</strong>
                      {when && <time>{formatWhen(when)}</time>}
                    </span>
                    <span className={thread.closed ? "preview is-closed" : thread.nudge ? "preview is-quiet" : "preview"}>
                      {thread.unread && !thread.closed && <span className="unread" aria-label="Unread" />}
                      {thread.closed ? "Chat closed · " : ""}
                      {preview}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
