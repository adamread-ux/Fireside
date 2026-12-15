import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { IdCheck } from "../components/IdCheck";
import { Recorder } from "../components/Recorder";
import { INTERESTS, PROMPTS, TOWNS } from "../data/content";
import { ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";
import { INTENTIONS, PACES } from "../../shared/copy";
import { Membership } from "./Membership";

const steps = ["Your account", "Your date of birth", "Your town", "What you're hoping for", "About you", "Your intro", "ID check"];

function nameOk(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 2 && trimmed.length <= 24 && /^[\p{L}][\p{L} '\u2019-]{0,23}$/u.test(trimmed);
}

function yearsAgo(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toISOString().slice(0, 10);
}

export function Onboarding() {
  const { me, signup, saveAbout, saveDetails, uploadVideo, verifyId, skipId } = useApp();
  useTitle("Join");
  const [step, setStep] = useState(() => startStep(me));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState(me?.name ?? "");
  const [dob, setDob] = useState(me?.dateOfBirth && !me.dateOfBirth.endsWith("-01-01") ? me.dateOfBirth : "");
  const [town, setTown] = useState(me?.town ?? "");
  const [intention, setIntention] = useState(me?.details?.intention || "long-term");
  const [pace, setPace] = useState(me?.details?.pace || "message_first");
  const [hasChildren, setHasChildren] = useState(me?.details?.hasChildren || "");
  const [showChildren, setShowChildren] = useState(me?.details?.hasChildrenVisibility === "profile");
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const prompt of me?.prompts ?? []) initial[prompt.question] = prompt.answer;
    return initial;
  });
  const [interests, setInterests] = useState<string[]>(me?.interests ?? []);
  const [consents, setConsents] = useState({ terms: false, privacy: false, age: false, guidelines: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem("fireside-join");
    if (!saved || me) return;
    try {
      const draft = JSON.parse(saved) as { email?: string; name?: string; dob?: string; town?: string };
      if (draft.email) setEmail(draft.email);
      if (draft.name) setName(draft.name);
      if (draft.dob) setDob(draft.dob);
      if (draft.town) setTown(draft.town);
    } catch {
      sessionStorage.removeItem("fireside-join");
    }
  }, [me]);

  useEffect(() => {
    sessionStorage.setItem("fireside-join", JSON.stringify({ email, name, dob, town, intention, pace, answers, interests }));
  }, [email, name, dob, town, intention, pace, answers, interests]);

  useEffect(() => {
    if (!me || step !== 3) return;
    const timer = window.setTimeout(() => {
      void saveDetails({
        intention: intention as "long-term",
        pace: pace as "message_first",
        hasChildren: (hasChildren || "") as "yes",
        hasChildrenVisibility: showChildren ? "profile" : "hidden",
      }).catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
    // saveDetails is recreated each render; the fields are the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, step, intention, pace, hasChildren, showChildren]);

  if (me?.finishedIntro) return <Navigate to="/discover" replace />;
  if (step === 7) return <Membership intro onRetake={() => setStep(5)} />;

  const filledPrompts = PROMPTS.filter((question) => (answers[question] ?? "").trim().length >= 10);
  const aboutOk = filledPrompts.length >= 2 && interests.length >= 3;
  const agreed = consents.terms && consents.privacy && consents.age && consents.guidelines;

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
      await signup({ email, password, name: name.trim(), dob, town, consents });
      sessionStorage.removeItem("fireside-join");
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t create that account.");
    } finally {
      setSaving(false);
    }
  }

  async function saveIntentions(skip: boolean) {
    setSaving(true);
    setError(null);
    try {
      await saveDetails(
        skip
          ? { intention: "unsure", pace: "" }
          : {
              intention: intention as "long-term",
              pace: pace as "message_first",
              hasChildren: hasChildren as "yes",
              hasChildrenVisibility: showChildren ? "profile" : "hidden",
            },
      );
      setStep(4);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn’t save that.");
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
      setStep(5);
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
        {error && (
          <p className="note warn" role="alert">
            {error}
          </p>
        )}

        {step === 0 && (
          <>
            <h1 className="display small">Welcome. Let’s make you an account.</h1>
            <p className="help">Email and a password. No social login, and we don’t sell your details.</p>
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
            <label className="choice">
              <input type="checkbox" checked={consents.age} onChange={(event) => setConsents((current) => ({ ...current, age: event.target.checked }))} />
              <span>I’m 18 or over. Fireside is for adults aged 30 to 45.</span>
            </label>
            <label className="choice">
              <input type="checkbox" checked={consents.terms} onChange={(event) => setConsents((current) => ({ ...current, terms: event.target.checked }))} />
              <span>I agree to the membership terms. There’s one plan, nothing is charged in this preview, and I can cancel in the app.</span>
            </label>
            <label className="choice">
              <input type="checkbox" checked={consents.privacy} onChange={(event) => setConsents((current) => ({ ...current, privacy: event.target.checked }))} />
              <span>I’ve read that Fireside stores my profile on this server and I can export or delete it.</span>
            </label>
            <label className="choice">
              <input type="checkbox" checked={consents.guidelines} onChange={(event) => setConsents((current) => ({ ...current, guidelines: event.target.checked }))} />
              <span>I’ll be kind, I won’t ask anyone for money, and I won’t share children’s details.</span>
            </label>
            <button type="button" className="btn btn-clay" disabled={!nameOk(name) || password.length < 8 || !email.includes("@") || !agreed} onClick={() => setStep(1)}>
              Continue
            </button>
            <p className="help">
              Already joined? <Link to="/login">Log in</Link>
            </p>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="display small">What’s your date of birth?</h1>
            <p className="help">
              We ask so the app stays for adults, and specifically for people aged 30 to 45. This is a declaration from you. A formal age check needs a provider we haven’t connected. Your exact date isn’t shown on your profile — only your age.
            </p>
            <label className="field">
              <span>Date of birth</span>
              <input type="date" value={dob} min={yearsAgo(46)} max={yearsAgo(30)} onChange={(event) => setDob(event.target.value)} data-testid="dob" />
            </label>
            <div className="stack">
              <button type="button" className="btn btn-clay" disabled={!dob} onClick={() => setStep(2)}>
                Continue
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
                Back
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="display small">Which town are you in?</h1>
            <p className="help">We only show your town, and a rounded distance. Never a street or a precise location.</p>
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
            <h1 className="display small">What are you hoping for?</h1>
            <p className="help">Most people here want something lasting. Say so plainly, or choose something else. You can skip this and fill it in later. Dealbreakers can be set on your profile.</p>
            <fieldset className="choices">
              <legend>Intention</legend>
              {INTENTIONS.map((item) => (
                <label key={item.id} className={intention === item.id ? "choice selected" : "choice"}>
                  <input type="radio" name="intention" checked={intention === item.id} onChange={() => setIntention(item.id)} />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="choices">
              <legend>Pace</legend>
              {PACES.map((item) => (
                <label key={item.id} className={pace === item.id ? "choice selected" : "choice"}>
                  <input type="radio" name="pace" checked={pace === item.id} onChange={() => setPace(item.id)} />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              <span>Children — optional</span>
              <select value={hasChildren} onChange={(event) => setHasChildren(event.target.value)}>
                <option value="">Prefer not to say yet</option>
                <option value="yes">I have children</option>
                <option value="no">I don’t have children</option>
              </select>
            </label>
            <p className="help">Many parents keep this off their profile until they’re ready. We never ask for names, schools or routines.</p>
            <label className="choice">
              <input type="checkbox" checked={showChildren} onChange={(event) => setShowChildren(event.target.checked)} />
              <span>Show this on my profile</span>
            </label>
            <div className="stack">
              <button type="button" className="btn btn-clay" disabled={saving} onClick={() => void saveIntentions(false)}>
                {saving ? "Saving…" : "Continue"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void saveIntentions(true)}>
                Skip for now
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="display small">A little about you</h1>
            <p className="help">Answer at least two prompts, and pick three or more interests. This is saved when you continue.</p>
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
            <button type="button" className="btn btn-clay" disabled={!aboutOk || saving} onClick={() => void savePrompts()}>
              {saving ? "Saving…" : "Continue"}
            </button>
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="display small">A short hello, recorded now</h1>
            <p className="help">
              10 to 15 seconds, live from this phone. Face a window if you can, and look at the camera. New intros are checked before they appear. There is no upload — that’s how we keep profiles real.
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
                  setStep(6);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "We couldn’t save that intro.");
                } finally {
                  setSaving(false);
                }
              }}
            />
            <button type="button" className="btn btn-ghost" onClick={() => setStep(4)}>
              Back
            </button>
          </>
        )}

        {step === 6 && (
          <IdCheck onVerified={() => void verifyId().then(() => setStep(7))} onLater={() => void skipId().then(() => setStep(7))} onContinue={() => setStep(7)} />
        )}
      </div>
    </div>
  );
}

function startStep(me: ReturnType<typeof useApp>["me"]): number {
  if (!me) return 0;
  if (!me.details?.intention && !me.details?.pace) return 3;
  if (me.prompts.length < 2) return 4;
  if (!me.hasVideo) return 5;
  if (!me.idVerified && !me.idSkipped) return 6;
  return 7;
}
