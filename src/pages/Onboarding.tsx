import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { IdCheck } from "../components/IdCheck";
import { Recorder } from "../components/Recorder";
import { INTERESTS, PROMPTS, TOWNS } from "../data/content";
import { ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";
import { Membership } from "./Membership";

const steps = ["Your account", "Your age", "Your town", "About you", "Your intro", "ID check"];

function nameOk(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 2 && trimmed.length <= 24 && /^[\p{L}][\p{L} '\u2019-]{0,23}$/u.test(trimmed);
}

export function Onboarding() {
  const { me, signup, saveAbout, uploadVideo, verifyId, skipId } = useApp();
  useTitle("Join");
  const [step, setStep] = useState(() => startStep(me));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState(me?.name ?? "");
  const [age, setAge] = useState(me?.age ?? 36);
  const [town, setTown] = useState(me?.town ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const prompt of me?.prompts ?? []) initial[prompt.question] = prompt.answer;
    return initial;
  });
  const [interests, setInterests] = useState<string[]>(me?.interests ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (me?.finishedIntro) return <Navigate to="/discover" replace />;
  if (step === 6) return <Membership intro onRetake={() => setStep(4)} />;

  const filledPrompts = PROMPTS.filter((question) => (answers[question] ?? "").trim().length >= 10);
  const aboutOk = filledPrompts.length >= 2 && interests.length >= 3;

  function toggleInterest(interest: string) {
    setInterests((current) => {
      if (current.includes(interest)) return current.filter((item) => item !== interest);
      if (current.length >= 8) return current;
      return [...current, interest];
    });
  }

  async function createAccount() {
    setSaving(true);
    setError(null);
    try {
      await signup({ email, password, name: name.trim(), age, town });
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t create that account.");
    } finally {
      setSaving(false);
    }
  }

  async function savePrompts() {
    setSaving(true);
    setError(null);
    try {
      await saveAbout(
        filledPrompts.map((question) => ({ question, answer: answers[question].trim() })),
        interests,
      );
      setStep(4);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t save that.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="scroll join">
        <header className="brand-row">
          <Link to="/" className="text-link">
            Fireside
          </Link>
          <span className="step-count">
            {step + 1} of {steps.length}
          </span>
        </header>
        <p className="eyebrow">{steps[step]}</p>
        <div className="dots" aria-hidden="true">
          {steps.map((label, index) => (
            <span key={label} className={index <= step ? "dot on" : "dot"} />
          ))}
        </div>
        {error && <p className="note warn">{error}</p>}

        {step === 0 && (
          <>
            <h1 className="display small">Create your account</h1>
            <p className="help">Email and a password. This stays with Fireside, not with a social login.</p>
            <label className="field">
              <span>Email</span>
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" data-testid="email" />
            </label>
            <label className="field">
              <span>Password</span>
              <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={8} data-testid="password" />
            </label>
            <label className="field">
              <span>First name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" maxLength={24} placeholder="e.g. Hannah" data-testid="name" />
            </label>
            <button type="button" className="btn btn-clay" disabled={!nameOk(name) || password.length < 8 || !email.includes("@")} onClick={() => setStep(1)}>
              Continue
            </button>
            <p className="help">
              Already joined? <Link to="/login">Log in</Link>
            </p>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="display small">How old are you?</h1>
            <p className="help">Fireside is only for people aged 30 to 45, so everyone is in a similar stage of life.</p>
            <div className="stepper">
              <button type="button" aria-label="Younger" onClick={() => setAge((value) => Math.max(30, value - 1))} disabled={age <= 30}>
                −
              </button>
              <p aria-live="polite">
                <strong>{age}</strong>
              </p>
              <button type="button" aria-label="Older" onClick={() => setAge((value) => Math.min(45, value + 1))} disabled={age >= 45}>
                +
              </button>
            </div>
            <div className="stack">
              <button type="button" className="btn btn-clay" onClick={() => setStep(2)}>
                Continue
              </button>
              {!me && (
                <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
                  Back
                </button>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="display small">Which town are you in?</h1>
            <p className="help">We’re opening in Kent, starting with Maidstone, Canterbury and Tunbridge Wells.</p>
            <div className="town-list" role="listbox" aria-label="Towns in Kent">
              {TOWNS.map((item) => (
                <button type="button" key={item.name} className={town === item.name ? "town-btn on" : "town-btn"} aria-selected={town === item.name} onClick={() => setTown(item.name)}>
                  <span>{item.name}</span>
                  {item.launch && <em>Open now</em>}
                </button>
              ))}
            </div>
            <div className="stack sticky-actions">
              <button type="button" className="btn btn-clay" disabled={!town || saving} onClick={() => void createAccount()}>
                {saving ? "Creating…" : "Create account"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
                Back
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="display small">A little about you</h1>
            <p className="help">Answer at least two prompts, and pick three or more interests. Eight is plenty.</p>
            {PROMPTS.map((question) => (
              <label className="field" key={question}>
                <span>{question}</span>
                <textarea value={answers[question] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [question]: event.target.value }))} maxLength={180} rows={3} />
              </label>
            ))}
            <p className="label">Interests · {interests.length} selected</p>
            <div className="interest-grid">
              {INTERESTS.map((interest) => {
                const on = interests.includes(interest);
                return (
                  <button type="button" key={interest} className={on ? "chip press on" : "chip press"} aria-pressed={on} onClick={() => toggleInterest(interest)}>
                    {interest}
                  </button>
                );
              })}
            </div>
            <div className="stack">
              <button type="button" className="btn btn-clay" disabled={!aboutOk || saving} onClick={() => void savePrompts()}>
                {saving ? "Saving…" : "Continue"}
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="display small">A short hello, recorded now</h1>
            <p className="help">
              10 to 15 seconds, live from this phone. New intros are checked before they appear in Discover. There is no upload.
            </p>
            <Recorder
              name={name.trim() || me?.name || ""}
              town={town || me?.town || "Kent"}
              saving={saving}
              onSaved={async (blob, seconds) => {
                setSaving(true);
                setError(null);
                try {
                  await uploadVideo(blob, seconds);
                  setStep(5);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "We couldn’t save that intro.");
                } finally {
                  setSaving(false);
                }
              }}
            />
            <button type="button" className="btn btn-ghost" onClick={() => setStep(3)}>
              Back
            </button>
          </>
        )}

        {step === 5 && (
          <IdCheck
            onVerified={() => void verifyId().then(() => setStep(6))}
            onLater={() => void skipId().then(() => setStep(6))}
            onContinue={() => setStep(6)}
          />
        )}
      </div>
    </div>
  );
}

function startStep(me: ReturnType<typeof useApp>["me"]): number {
  if (!me) return 0;
  if (me.prompts.length < 2) return 3;
  if (!me.hasVideo) return 4;
  if (!me.idVerified && !me.idSkipped) return 5;
  return 6;
}
