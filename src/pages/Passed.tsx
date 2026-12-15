import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp, type SparkCard } from "../state/store";

export function Passed() {
  const { like } = useApp();
  useTitle("Second Spark");
  const [people, setPeople] = useState<SparkCard[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api<{ people: SparkCard[] }>("/api/passed")
      .then((data) => setPeople(data.people))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/discover" className="text-link">
          Today
        </Link>
        <span className="top-title">Second Spark</span>
      </header>
      <div className="scroll list-page">
        <h1 className="display small">Someone you passed</h1>
        <p className="help">Saying hello again never overrides a block, and it doesn’t undo someone who has already said no. If they haven’t liked you, it simply waits.</p>
        {error && <p className="note warn">{error}</p>}
        {people.length === 0 && <p className="demo-note">You haven’t passed on anyone.</p>}
        <ul className="people">
          {people.map((card) => (
            <li key={card.profile.id}>
              <article className="report-card">
                <strong>
                  {card.profile.name}, {card.profile.age}
                </strong>
                <p>
                  {card.profile.town}
                  {card.profile.isSample ? " · Sample" : ""}
                </p>
                <p className="help">{card.reasons[0]}</p>
                <button type="button" className="btn btn-line" onClick={() => void like(card.profile.id).then(() => setPeople((current) => current.filter((item) => item.profile.id !== card.profile.id)))}>
                  Say hello
                </button>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
