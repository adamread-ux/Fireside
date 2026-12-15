import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BlockSheet, ReportSheet } from "../components/ReportSheet";
import { Mark } from "../components/Mark";
import { SampleVideo } from "../components/SampleVideo";
import { firstName } from "../data/profiles";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Discover() {
  const { me, discover, like, pass, undoPass, clearPasses, reportPerson, blockPerson } = useApp();
  const navigate = useNavigate();
  useTitle("Discover");
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null);
  const [match, setMatch] = useState<{ name: string; matchId: string } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const current = discover[0];

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 6000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  function onPass() {
    if (!current) return;
    const person = current;
    void pass(person.id).then(() => setUndo({ id: person.id, name: firstName(person.name) }));
  }

  function onLike() {
    if (!current) return;
    const person = current;
    void like(person.id).then((result) => {
      if (result.matched && result.matchId) setMatch({ name: firstName(person.name), matchId: result.matchId });
    });
  }

  return (
    <div className="page">
      <header className="topbar">
        <span className="brand-inline">
          <Mark size={22} /> Fireside
        </span>
        <span className="town-label">{me?.town ?? "Kent"}</span>
      </header>
      {me?.videoStatus === "pending" && (
        <p className="demo-note pending-note">Your intro is with the team. You can look around. It appears in Discover once it’s approved.</p>
      )}

      {!current ? (
        <div className="scroll empty">
          <h1 className="display small">You’ve seen everyone for now.</h1>
          <p>People nearby who you haven’t liked or passed will show up here.</p>
          <button type="button" className="btn btn-line" onClick={() => void clearPasses()}>
            Look again at people you passed
          </button>
        </div>
      ) : (
        <>
          <div className="scroll discover" data-testid="discover-card">
            <SampleVideo key={current.id} profile={current} />
            <div className="profile-copy">
              {current.intro.length === 0 && (
                <div className="who">
                  <h2>
                    {current.name}, {current.age}
                  </h2>
                  <p>{current.town}</p>
                </div>
              )}
              <div className="safety-row">
                <button type="button" data-testid="report" onClick={() => setReportOpen(true)}>
                  Report
                </button>
                <button type="button" data-testid="block" onClick={() => setBlockOpen(true)}>
                  Block
                </button>
              </div>
              {current.prompts.map((prompt) => (
                <figure className="prompt-block" key={prompt.question}>
                  <figcaption>{prompt.question}</figcaption>
                  <blockquote>{prompt.answer}</blockquote>
                </figure>
              ))}
              <div className="towns">
                {current.interests.map((interest) => (
                  <span className="chip" key={interest}>
                    {interest}
                  </span>
                ))}
              </div>
              <p className="footnote">Sample profile · fictional, for this preview. Your own intro is a real recording.</p>
            </div>
          </div>
          {undo && (
            <div className="undo">
              <span>Passed on {undo.name}</span>
              <button
                type="button"
                onClick={() => {
                  void undoPass(undo.id);
                  setUndo(null);
                }}
              >
                Undo
              </button>
            </div>
          )}
          <div className="decision">
            <button type="button" className="btn pass-btn" data-testid="pass" onClick={onPass}>
              Pass
            </button>
            <button type="button" className="btn like-btn" data-testid="like" onClick={onLike}>
              Like
            </button>
          </div>
        </>
      )}

      {current && reportOpen && (
        <ReportSheet
          name={firstName(current.name)}
          onCancel={() => setReportOpen(false)}
          onSend={(reason, note) => reportPerson(current.id, reason, note)}
        />
      )}
      {current && blockOpen && (
        <BlockSheet
          name={firstName(current.name)}
          onCancel={() => setBlockOpen(false)}
          onBlock={() => {
            blockPerson(current.id);
            setBlockOpen(false);
          }}
        />
      )}

      {match && (
        <div className="backdrop" data-testid="match-dialog">
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => (
              <i key={index} style={{ left: `${(index * 17) % 100}%`, animationDelay: `${(index % 6) * 0.08}s`, background: ["#ff4d4d", "#ff2e7e", "#ffb020", "#2a0e3d"][index % 4] }} />
            ))}
          </div>
          <div className="sheet match-sheet" role="dialog" aria-modal="true" aria-labelledby="match-title">
            <Mark />
            <p className="eyebrow">It’s a match</p>
            <h2 id="match-title">You and {match.name} both said yes.</h2>
            <p>Say hello. People here actually reply.</p>
            <div className="stack">
              <button type="button" className="btn btn-clay" onClick={() => navigate(`/chats/${match.matchId}`)}>
                Open chat
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setMatch(null)}>
                Keep browsing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
