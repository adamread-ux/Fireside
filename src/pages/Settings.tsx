import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Settings() {
  const { me, blocks, unblockPerson, savePreferences, focus, logout } = useApp();
  const navigate = useNavigate();
  useTitle("Settings");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  if (!me) return null;

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Settings</span>
      </header>
      <div className="scroll list-page" data-testid="settings">
        <h1 className="display small">Who you see</h1>
        <p className="help">Ages {me.ageMin}–{me.ageMax}, within {me.distanceMiles} miles of {me.town}.</p>
        <div className="stack">
          <button type="button" className="btn btn-line" onClick={() => void savePreferences({ ageMin: 30, ageMax: 45, distanceMiles: 60 })}>
            All of Kent, ages 30–45
          </button>
          <button type="button" className="btn btn-line" onClick={() => void savePreferences({ ageMin: me.ageMin, ageMax: me.ageMax, distanceMiles: 15 })}>
            Closer towns, about 15 miles
          </button>
        </div>
        <h2 className="section-title">Interests in common</h2>
        <p className="help" data-testid="interest-threshold">
          Today’s Spark looks for people who share at least {me.interestMin ?? me.siteInterestMin ?? 3} of your interests.
          A higher number is pickier. Zero means interests don’t have to overlap. Dealbreakers, such as smoking if you set one, still come first.
        </p>
        <div className="nudge-actions">
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              const current = me.interestMin ?? me.siteInterestMin ?? 3;
              void api("/api/me/profile", {
                method: "PATCH",
                body: JSON.stringify({ interestMin: Math.max(0, current - 1) }),
              }).then(() => window.location.reload());
            }}
          >
            Loosen
          </button>
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              const current = me.interestMin ?? me.siteInterestMin ?? 3;
              void api("/api/me/profile", {
                method: "PATCH",
                body: JSON.stringify({ interestMin: Math.min(15, current + 1) }),
              }).then(() => window.location.reload());
            }}
          >
            Tighten
          </button>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => void api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ interestMin: null }) }).then(() => window.location.reload())}
        >
          Use Fireside’s usual number
        </button>
        <h2 className="section-title">Fireside Focus</h2>
        <p className="help">Pause your profile in discovery and keep your chats. You can turn this back on.</p>
        <button type="button" className="btn btn-line" onClick={() => void focus(!me.discoveryPaused)}>
          {me.discoveryPaused ? "Turn discovery back on" : "Pause discovery"}
        </button>
        <h2 className="section-title">Privacy</h2>
        <p className="help">Read receipts are off unless you choose them. Typing indicators can be switched off. We only show your town and a rounded distance.</p>
        <button type="button" className="btn btn-line" onClick={() => void api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ readReceipts: !me.readReceipts }) }).then(() => setMessage(me.readReceipts ? "Read receipts off." : "Read receipts on."))}>
          {me.readReceipts ? "Turn read receipts off" : "Turn read receipts on"}
        </button>
        <button type="button" className="btn btn-line" onClick={() => void api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ showTyping: me.showTyping === false }) }).then(() => setMessage("Typing preference saved."))}>
          {me.showTyping === false ? "Show when I’m typing" : "Hide when I’m typing"}
        </button>
        <h2 className="section-title">Your data</h2>
        <button
          type="button"
          className="btn btn-line"
          onClick={() =>
            void api<Record<string, unknown>>("/api/me/export").then((data) => {
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "fireside-export.json";
              link.click();
              URL.revokeObjectURL(url);
            })
          }
        >
          Download my data
        </button>
        <label className="field">
          <span>Password, to delete your account</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        </label>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() =>
            void api("/api/me", { method: "DELETE", body: JSON.stringify({ password }) })
              .then(() => logout())
              .then(() => navigate("/"))
              .catch((err: Error) => setMessage(err.message))
          }
        >
          Delete my account
        </button>
        {message && <p className="note ok">{message}</p>}
        <h2 className="section-title">Blocked people</h2>
        <p className="help">They stay out of Discover, matches and chats until you unblock them.</p>
        {blocks.length === 0 ? (
          <p className="demo-note">You haven’t blocked anyone.</p>
        ) : (
          <ul className="people">
            {blocks.map((profile) => (
              <li key={profile.id}>
                <div className="person static">
                  <span className="person-copy">
                    <strong>{profile.name}</strong>
                    <span>{profile.town}</span>
                  </span>
                  <button type="button" className="btn btn-line slim" onClick={() => void unblockPerson(profile.id)}>
                    Unblock
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
