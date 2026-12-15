import { useState } from "react";
import { Link } from "react-router-dom";
import { FEEDBACK_CATEGORIES } from "../../shared/copy";
import { api, ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";

export function Feedback() {
  useTitle("Feedback");
  const [category, setCategory] = useState("idea");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    try {
      const result = await api<{ message: string }>("/api/feedback", { method: "POST", body: JSON.stringify({ category, body }) });
      setMessage(result.message);
      setBody("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t send that.");
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Feedback</span>
      </header>
      <div className="scroll list-page">
        <h1 className="display small">Tell us how this feels.</h1>
        <p className="help">Ideas, bugs, frustrations, matching, or what you enjoy. A person reads these.</p>
        {message && <p className="note ok">{message}</p>}
        {error && <p className="note warn">{error}</p>}
        <fieldset className="choices">
          <legend className="sr">Kind of note</legend>
          {FEEDBACK_CATEGORIES.filter((item) => item.id !== "cancellation").map((item) => (
            <label key={item.id} className={category === item.id ? "choice selected" : "choice"}>
              <input type="radio" name="feedback" checked={category === item.id} onChange={() => setCategory(item.id)} />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span>Your note</span>
          <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} maxLength={1000} />
        </label>
        <button type="button" className="btn btn-clay" onClick={() => void send()}>
          Send
        </button>
      </div>
    </div>
  );
}
