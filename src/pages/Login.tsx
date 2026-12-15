import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Login() {
  const { login } = useApp();
  const navigate = useNavigate();
  useTitle("Log in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate("/discover");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="scroll join">
        <header className="brand-row">
          <Link to="/" className="text-link">
            Fireside
          </Link>
        </header>
        <p className="eyebrow">Welcome back</p>
        <h1 className="display small">Log in</h1>
        <form className="stack" onSubmit={(event) => void submit(event)}>
          {error && <p className="note warn">{error}</p>}
          <label className="field">
            <span>Email</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" data-testid="login-email" />
          </label>
          <label className="field">
            <span>Password</span>
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" data-testid="login-password" />
          </label>
          <button className="btn btn-clay" type="submit" disabled={busy}>
            {busy ? "Checking…" : "Log in"}
          </button>
        </form>
        <p className="help">
          New here? <Link to="/join">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
