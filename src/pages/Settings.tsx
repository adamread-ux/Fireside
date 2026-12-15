import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Settings() {
  const { me, blocks, unblockPerson, savePreferences } = useApp();
  useTitle("Settings");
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
