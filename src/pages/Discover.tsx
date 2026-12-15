import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { BlockSheet, ReportSheet } from "../components/ReportSheet";
import { Mark } from "../components/Mark";
import { SampleVideo } from "../components/SampleVideo";
import { paceLabel } from "../../shared/profile";
import { firstName } from "../data/profiles";
import { haptic } from "../lib/haptics";
import { useTitle } from "../lib/useTitle";
import { useApp, type SparkCard } from "../state/store";

export function Discover() {
  const { me, spark, like, pass, reportPerson, blockPerson, refresh } = useApp();
  const navigate = useNavigate();
  useTitle("Today");
  const [match, setMatch] = useState<{ name: string; matchId: string } | null>(null);
  const [report, setReport] = useState<SparkCard | null>(null);
  const [block, setBlock] = useState<SparkCard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const people = spark?.people ?? [];

  async function onLike(card: SparkCard) {
    setError(null);
    haptic(12);
    try {
      const result = await like(card.profile.id);
      if (result.matched && result.matchId) {
        haptic([12, 40, 18]);
        setMatch({ name: firstName(card.profile.name), matchId: result.matchId });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn’t save that.");
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <span className="brand-inline">
          <Mark size={22} /> Today
        </span>
        <span className="town-label">{me?.town ?? "Kent"}</span>
      </header>
      <div className="scroll discover">
        <p className="eyebrow">The Daily Spark</p>
        <h1 className="display small">A few people, chosen with care.</h1>
        {spark && (
          <p className="help" data-testid="local-count">
            {spark.density.real === 0
              ? "No real members within your distance yet. You’re early, and that’s all right."
              : `${spark.density.real} real ${spark.density.real === 1 ? "member" : "members"} with a live intro near you.`}
            {spark.density.showSamples && spark.density.samples > 0 ? ` ${spark.density.samples} sample profiles are marked and can be switched off.` : ""}
          </p>
        )}
        {me?.videoStatus === "pending" && <p className="demo-note pending-note">Your intro is with the team. You can look around. It appears for others once it’s approved.</p>}
        {error && (
          <p className="note warn" role="alert">
            {error}
          </p>
        )}

        {spark?.paused && (
          <div className="empty">
            <h2>Discovery is paused</h2>
            <p>Fireside Focus is on. Your chats stay open. Turn discovery back on whenever you like.</p>
            <Link className="btn btn-line" to="/settings">
              Settings
            </Link>
          </div>
        )}

        {spark?.heldForReplies && (
          <div className="empty" data-testid="your-turn">
            <h2>A few chats are waiting on you</h2>
            <p>
              You have {spark.waiting} conversations to reply to, or to close kindly. New introductions wait so nobody is left in a pile. This isn’t a penalty — say hello, or send a note and move on.
            </p>
            <Link className="btn btn-clay" to="/chats">
              Go to chats
            </Link>
          </div>
        )}

        {!spark?.paused && !spark?.heldForReplies && spark?.emptyBecauseThreshold && (
          <div className="empty" data-testid="interest-empty">
            <h2>No one shares {spark.interestThreshold} of your interests nearby yet.</h2>
            <p>
              {spark.blockedByThreshold} {spark.blockedByThreshold === 1 ? "person is" : "people are"} nearby, but you have fewer interests in common than you asked for. Dealbreakers still apply.
            </p>
            <button
              type="button"
              className="btn btn-clay"
              onClick={() =>
                void api("/api/me/profile", {
                  method: "PATCH",
                  body: JSON.stringify({ interestMin: Math.max(0, (spark?.interestThreshold ?? 3) - 1) }),
                }).then(() => refresh())
              }
            >
              Show people with fewer in common
            </button>
          </div>
        )}

        {!spark?.paused && !spark?.heldForReplies && !spark?.emptyBecauseThreshold && people.length === 0 && (
          <div className="empty">
            <h2>That’s everyone for today.</h2>
            <p>When someone new nearby is ready, they’ll be here. Passing someone doesn’t punish them.</p>
            <Link className="btn btn-line" to="/passed">
              Second Spark
            </Link>
          </div>
        )}

        <ul className="spark-list">
          {people.map((card) => (
            <li key={card.profile.id}>
              <article className="spark-card" data-testid="discover-card">
                <SampleVideo profile={card.profile} />
                <div className="profile-copy">
                  <div className="who">
                    <h2>
                      {card.profile.name}, {card.profile.age}
                    </h2>
                    <p>
                      {card.profile.town}
                      {card.distanceLabel ? ` · ${card.distanceLabel}` : ""}
                    </p>
                    {card.profile.activityLabel && <p className="help">{card.profile.activityLabel}</p>}
                  </div>
                  {card.profile.isSample && <p className="footnote">Sample profile · fictional, for this preview.</p>}
                  <ul className="reasons">
                    {card.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  {card.profile.pace && <p className="chip">{paceLabel(card.profile.pace)}</p>}
                  {card.profile.hasChildren && <p className="chip">{card.profile.hasChildren}</p>}
                  <div className="safety-row">
                    <button type="button" onClick={() => setReport(card)}>
                      Report
                    </button>
                    <button type="button" onClick={() => setBlock(card)}>
                      Block
                    </button>
                  </div>
                  <div className="nudge-actions">
                    <button type="button" className="btn pass-btn" onClick={() => void pass(card.profile.id).then(() => haptic(8))}>
                      Not for me
                    </button>
                    <button type="button" className="btn like-btn" onClick={() => void onLike(card)}>
                      Say hello
                    </button>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>

        {spark && spark.extraAvailable > 0 && !spark.heldForReplies && !spark.paused && (
          <Link className="btn btn-line" to="/discover/more">
            A few more people
          </Link>
        )}
        <p className="help">
          <Link to="/passed">Look again at someone you passed</Link>
        </p>
      </div>

      {report && (
        <ReportSheet
          name={firstName(report.profile.name)}
          onCancel={() => setReport(null)}
          onSend={(reason, note) => reportPerson(report.profile.id, reason, note)}
        />
      )}
      {block && (
        <BlockSheet
          name={firstName(block.profile.name)}
          onCancel={() => setBlock(null)}
          onBlock={() => {
            void blockPerson(block.profile.id);
            setBlock(null);
          }}
        />
      )}
      {match && (
        <div className="backdrop" data-testid="match-dialog">
          <div className="ember" aria-hidden="true" />
          <div className="sheet match-sheet" role="dialog" aria-modal="true" aria-labelledby="match-title">
            <Mark />
            <p className="eyebrow">A mutual spark</p>
            <h2 id="match-title">You and {match.name} both said yes.</h2>
            <p>Take your time. There is no timer.</p>
            <div className="stack">
              <button type="button" className="btn btn-clay" onClick={() => navigate(`/chats/${match.matchId}`)}>
                Open chat
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setMatch(null)}>
                Back to today
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
