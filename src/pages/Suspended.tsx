import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Suspended() {
  const { suspensionNote, logout } = useApp();
  const navigate = useNavigate();
  useTitle("Account paused");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function appeal() {
    setError(null);
    try {
      const result = await api<{ message: string }>("/api/me/appeal", { method: "POST", body: JSON.stringify({ note }) });
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t send that.");
    }
  }

  return (
    <div className="page">
      <div className="scroll join">
        <p className="eyebrow">Account paused</p>
        <h1 className="display small">A moderator has paused this account.</h1>
        <p className="help">{suspensionNote}</p>
        <p className="help">You can appeal. A person will read it. You can also export or delete your data from here if you ask support — or delete below once you confirm your password with the team. For now, send an appeal.</p>
        {message && <p className="note ok">{message}</p>}
        {error && <p className="note warn">{error}</p>}
        <label className="field">
          <span>What should we look at again?</span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} />
        </label>
        <button type="button" className="btn btn-clay" onClick={() => void appeal()}>
          Send appeal
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => void logout().then(() => navigate("/"))}
        >
          Log out
        </button>
      </div>
    </div>
  );
}
