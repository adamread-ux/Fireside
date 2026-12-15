import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { paceLabel } from "../../shared/profile";
import { api } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp, type SparkCard } from "../state/store";

export function More() {
  const { like, pass } = useApp();
  useTitle("A few more");
  const [people, setPeople] = useState<SparkCard[]>([]);

  useEffect(() => {
    void api<{ people: SparkCard[] }>("/api/discover/extra").then((data) => setPeople(data.people));
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/discover" className="text-link">
          Today
        </Link>
        <span className="top-title">A few more</span>
      </header>
      <div className="scroll list-page">
        <h1 className="display small">A little further down the list</h1>
        <p className="help">Still a short list. Relevance first, not an endless stack.</p>
        {people.length === 0 && <p className="demo-note">No one else just now.</p>}
        <ul className="people">
          {people.map((card) => (
            <li key={card.profile.id}>
              <article className="report-card">
                <strong>
                  {card.profile.name}, {card.profile.age}
                </strong>
                <p>{card.distanceLabel || card.profile.town}</p>
                {card.profile.pace && <p className="help">{paceLabel(card.profile.pace)}</p>}
                <p className="help">{card.reasons[0]}</p>
                <div className="nudge-actions">
                  <button type="button" className="btn btn-line" onClick={() => void pass(card.profile.id).then(() => setPeople((current) => current.filter((item) => item.profile.id !== card.profile.id)))}>
                    Not for me
                  </button>
                  <button type="button" className="btn btn-clay" onClick={() => void like(card.profile.id)}>
                    Say hello
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
