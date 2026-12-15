import { Link, useNavigate } from "react-router-dom";
import { PRICE } from "../data/content";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

const included = [
  "Every video-verified profile",
  "Likes, matches and messages — nothing locked",
  "A kind close when you’re not feeling it",
  "The nudge, if a chat goes quiet",
];

export function Membership({ intro = false, onRetake }: { intro?: boolean; onRetake?: () => void }) {
  const { me, join, finishIntro } = useApp();
  const navigate = useNavigate();
  useTitle("Membership");

  async function becomeMember() {
    await join();
    if (intro) navigate("/discover");
  }

  async function lookAround() {
    await finishIntro();
    navigate("/discover");
  }

  return (
    <div className="page">
      <div className="scroll membership">
        {!intro && (
          <header className="topbar">
            <Link to="/profile" className="text-link">
              You
            </Link>
            <span className="top-title">Membership</span>
          </header>
        )}
        {intro && <p className="eyebrow">Last step</p>}
        <h1 className="display small">{intro ? `You’re in, ${me?.name ?? "there"}.` : "One membership."}</h1>
        <p className="lede tight">
          Fireside will have a single monthly membership, with the whole app included. This preview does not take
          payment.
        </p>

        <section className="price-card" data-testid="membership-price">
          <p className="price-pill">Placeholder price</p>
          <p className="price">
            <span>{PRICE}</span>
            <small>/ month</small>
          </p>
          <p className="help">Shown so you can see the idea. You will not be charged.</p>
          <ul className="include-list">
            {included.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="help">This is the only plan. There is no premium tier, and nothing is sold separately.</p>
        </section>

        {me?.member ? (
          <p className="note ok" data-testid="member-status">
            You’re a member of this preview. You have not been charged.
          </p>
        ) : (
          <button type="button" className="btn btn-clay" data-testid="join" onClick={becomeMember}>
            Join Fireside
          </button>
        )}

        {intro && (
          <div className="stack">
            {me?.member ? (
              <button type="button" className="btn btn-clay" onClick={() => navigate("/discover")}>
                Start browsing
              </button>
            ) : (
              <button type="button" className="btn btn-line" data-testid="look-around" onClick={lookAround}>
                Look around the preview
              </button>
            )}
            {onRetake && (
              <button type="button" className="btn btn-ghost" onClick={onRetake}>
                Record your intro again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
