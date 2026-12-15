import { useState } from "react";
import { IdBadge } from "./VerifiedBadge";

export function IdCheck({
  onVerified,
  onLater,
  onContinue,
}: {
  onVerified: () => void;
  onLater: () => void;
  onContinue?: () => void;
}) {
  const [phase, setPhase] = useState<"ready" | "checking" | "done">("ready");

  function check() {
    if (phase !== "ready") return;
    setPhase("checking");
    window.setTimeout(() => {
      setPhase("done");
      onVerified();
    }, 700);
  }

  return (
    <div data-testid="id-check">
      <h1 className="display small">A quick ID check</h1>
      <p className="help">
        A photo ID and a selfie, checked against each other. This preview only simulates that match. Nothing is
        photographed, uploaded or stored.
      </p>
      <div className="id-pair" aria-hidden="true">
        <div className="id-card">
          <span>Photo ID</span>
          <i />
        </div>
        <div className="id-selfie">
          <span>Selfie</span>
          <b />
        </div>
      </div>
      {phase === "done" ? (
        <div className="stack">
          <div className="note ok">
            <IdBadge />
            <p>Matched. You’ll see this badge beside Video verified.</p>
          </div>
          {onContinue && (
            <button type="button" className="btn btn-clay" data-testid="id-continue" onClick={onContinue}>
              Continue
            </button>
          )}
        </div>
      ) : (
        <div className="stack">
          <button type="button" className="btn btn-clay" data-testid="check-id" disabled={phase === "checking"} onClick={check}>
            {phase === "checking" ? "Checking the match…" : "Check the match"}
          </button>
          <button type="button" className="btn btn-line" data-testid="id-later" onClick={onLater}>
            Do this later
          </button>
          <p className="help">You can browse either way. You can’t send a message until this is done.</p>
        </div>
      )}
    </div>
  );
}
