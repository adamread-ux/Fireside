import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CANCEL_REASONS, PRICE } from "../../shared/copy";
import { api } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

const included = [
  "Today’s Spark, messages, dates and meet-ups",
  "Safety tools, including block and report",
  "The same visibility as every other member",
  "A kind close when you’re not feeling it",
];

type Billing = { freeLaunch: boolean; foundingOffer: boolean; note: string; live: boolean; priceLabel: string };

export function Membership({ intro = false, onRetake }: { intro?: boolean; onRetake?: () => void }) {
  const { me, join, finishIntro, cancelMembership } = useApp();
  const navigate = useNavigate();
  useTitle("Membership");
  const [billing, setBilling] = useState<Billing | null>(null);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void api<Billing>("/api/billing").then(setBilling);
  }, []);

  async function becomeMember() {
    await join();
    if (intro) navigate("/discover");
  }

  const status = me?.membershipStatus ?? (me?.member ? "launch_free" : "none");
  const active = status === "launch_free" || status === "founding" || status === "active";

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
          One plan. No boosts, no coins, no paid likes, and no one is hidden because they didn’t pay. {PRICE} a month
          when payments go live. {billing?.note}
        </p>
        <section className="price-card" data-testid="membership-price">
          <p className="price-pill">{billing?.freeLaunch ? "Free launch" : billing?.foundingOffer ? "Founding offer" : "Not live"}</p>
          <p className="price">
            <span>{PRICE}</span>
            <small>/ month</small>
          </p>
          <ul className="include-list">
            {included.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="help">Payments are not connected. You will not be charged, and there is no early-exit fee.</p>
        </section>

        {active ? (
          <p className="note ok" data-testid="member-status">
            {status === "founding" ? "Founding member place held. " : status === "launch_free" ? "You’re in the free launch. " : ""}
            You have not been charged.
          </p>
        ) : (
          <button type="button" className="btn btn-clay" data-testid="join" onClick={() => void becomeMember()}>
            {billing?.freeLaunch ? "Join the free launch" : "Hold a founding place"}
          </button>
        )}

        {active && !intro && (
          <div className="stack">
            {!confirming ? (
              <button type="button" className="btn btn-line" onClick={() => setConfirming(true)}>
                Cancel membership
              </button>
            ) : (
              <>
                <p className="help">Cancel in one more tap. A reason is optional. Your chats stay. Discovery pauses until you turn it back on — you weren’t charged.</p>
                <label className="field">
                  <span>Why, if you’d like to say</span>
                  <select value={reason} onChange={(event) => setReason(event.target.value)}>
                    <option value="">Skip</option>
                    {CANCEL_REASONS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn btn-clay" data-testid="confirm-cancel" onClick={() => void cancelMembership(reason)}>
                  Confirm cancellation
                </button>
              </>
            )}
          </div>
        )}

        {intro && (
          <div className="stack">
            {active ? (
              <button type="button" className="btn btn-clay" onClick={() => navigate("/discover")}>
                See today’s Spark
              </button>
            ) : (
              <button type="button" className="btn btn-line" data-testid="look-around" onClick={() => void finishIntro().then(() => navigate("/discover"))}>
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
