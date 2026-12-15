import { Link } from "react-router-dom";
import { PRICE } from "../data/content";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";
import { Mark } from "../components/Mark";

export function Landing() {
  const { me } = useApp();
  useTitle("Fireside");
  const ready = me?.finishedIntro;
  const to = ready ? "/discover" : "/join";
  const label = ready ? "Open Fireside" : me?.hasVideo ? "Finish joining" : "Create your profile";

  return (
    <div className="page">
      <div className="scroll landing">
        <div className="hero">
          <header className="brand-row">
            <Mark />
            <span className="wordmark">Fireside</span>
          </header>
          <p className="eyebrow">Kent · ages 30 to 45</p>
          <h1 className="display">Real people who actually reply.</h1>
          <p className="lede">
            A dating app for singles with a life already underway. A small daily set of people, a kind way to say no,
            and one membership with everything included. Opening in Maidstone, Canterbury and Tunbridge Wells.
          </p>
          <Link className="btn btn-clay" to={to} data-testid="start">
            {label}
          </Link>
          {!me && (
            <p className="help">
              Already have an account? <Link to="/login">Log in</Link>
            </p>
          )}
          <p className="help">A few minutes. You’ll record a 10–15 second hello, live, before you can browse.</p>
        </div>

        <section className="feature">
          <p className="feature-no">01</p>
          <h2>A real hello, recorded live</h2>
          <p>
            Every profile needs a short video filmed in the app, with the camera on this phone. Uploading an old clip
            isn’t allowed. No video, no browsing and no matching. Look for the Video verified badge.
          </p>
        </section>
        <section className="feature">
          <p className="feature-no">02</p>
          <h2>A kind close, instead of silence</h2>
          <p>
            When it’s not a match, say so. Not feeling it sends a warm note and closes the chat. If a conversation goes
            quiet for a few days, the quiet person is asked: still keen, or not feeling it? The other person gets a
            clear, respectful notice.
          </p>
        </section>

        <section className="member-strip">
          <p className="eyebrow">One membership</p>
          <h2>Everything included.</h2>
          <p>
            No boosts, no coins, no paid visibility. <strong>{PRICE}/month</strong> when payments are connected. Nothing
            is charged in this preview, and you can cancel in two taps.
          </p>
        </section>

        <section>
          <p className="eyebrow">Opening in</p>
          <div className="towns">
            <span className="chip launch">Maidstone</span>
            <span className="chip launch">Canterbury</span>
            <span className="chip launch">Tunbridge Wells</span>
            <span className="chip">and more of Kent</span>
          </div>
        </section>

        <p className="footnote">
          Accounts, intros and chats are shared on this server. Sample profiles are fictional and marked as sample.
        </p>
      </div>
    </div>
  );
}
