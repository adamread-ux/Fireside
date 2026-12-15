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
      <h1 className="display small">An optional ID check</h1>
      <p className="help">
        This is not a real identity check. Nothing is photographed or stored. A provider such as Yoti would do the
        actual check, quickly and privately, before we could show a genuine badge. You can skip it and still use
        Fireside. Your live video intro is what lets people see you.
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
            <p>Preview mark only. This is not a real ID check, and it isn’t stored as a document.</p>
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
            {phase === "checking" ? "Marking the preview…" : "Try the preview check"}
          </button>
          <button type="button" className="btn btn-line" data-testid="id-later" onClick={onLater}>
            Skip — I’ll do this later
          </button>
          <p className="help">You can browse and message either way while this check isn’t live.</p>
        </div>
      )}
    </div>
  );
}
