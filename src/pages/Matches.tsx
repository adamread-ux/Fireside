import { Link } from "react-router-dom";
import { Portrait } from "../components/Portrait";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Matches() {
  const { threads } = useApp();
  useTitle("Matches");

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="top-title">Matches</h1>
      </header>
      <div className="scroll list-page">
        <p className="demo-note">A match appears when you have both said yes. Sample profiles are fictional and do not like you back unless a demo switch is on.</p>
        {threads.length === 0 && (
          <div className="empty">
            <h2>No matches yet</h2>
            <p>Like someone on Discover. If they’ve said yes too, you’ll land here.</p>
          </div>
        )}
        <ul className="people">
          {threads.map((thread) => (
            <li key={thread.id}>
              <Link to={`/chats/${thread.id}`} className="person">
                <span className="avatar">
                  <Portrait profile={thread.profile} />
                </span>
                <span className="person-copy">
                  <strong>
                    {thread.profile.name}, {thread.profile.age}
                  </strong>
                  <span>
                    {thread.profile.town}
                    {thread.closed ? " · Chat closed" : ""}
                    {thread.profile.isSample ? " · Sample" : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
