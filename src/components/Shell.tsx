import { useEffect, useState } from "react";
import { NavLink, Outlet, useMatch } from "react-router-dom";
import { useApp } from "../state/store";

function IconDiscover() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 8h8M8 12h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconMatches() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 19s-7-4.2-7-8.2C5 8 6.8 6.4 8.8 6.4c1.2 0 2.3.6 3.2 1.6.9-1 2-1.6 3.2-1.6 2 0 3.8 1.6 3.8 4.4C19 14.8 12 19 12 19z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconChats() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 6.5h14v9H8l-3 2.5v-11.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconYou() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6.5 18.5c1.2-2.4 3-3.5 5.5-3.5s4.3 1.1 5.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Shell() {
  const { threads, refresh, link } = useApp();
  const inThread = useMatch("/chats/:id");
  const needsYou = threads.filter((thread) => !thread.closed && (thread.unread || thread.nudge)).length;
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const on = () => {
      setOffline(false);
      void refresh();
    };
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [refresh]);

  return (
    <>
      {(offline || link !== "live") && (
        <p className="offline" role="status">
          {offline || link === "offline" ? "You’re offline. We’ll try again when you’re back." : "The connection is slow. Reconnecting…"}
          <button type="button" onClick={() => void refresh()}>
            Retry
          </button>
        </p>
      )}
      <div className="screen">
        <Outlet />
      </div>
      {!inThread && (
        <nav className="nav" aria-label="Primary">
          <NavLink to="/discover" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            <IconDiscover />
            Today
          </NavLink>
          <NavLink to="/matches" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            <IconMatches />
            Matches
            <span className="sr">People you have matched with</span>
          </NavLink>
          <NavLink to="/chats" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            <IconChats />
            Chats
            {needsYou > 0 && <span className="nav-count">{needsYou}</span>}
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            <IconYou />
            You
          </NavLink>
        </nav>
      )}
    </>
  );
}
