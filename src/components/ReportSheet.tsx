import { useEffect, useState } from "react";
import { REPORT_REASONS } from "../data/content";
import type { ReportReason } from "../types";

export function ReportSheet({
  name,
  onCancel,
  onSend,
}: {
  name: string;
  onCancel: () => void;
  onSend: (reason: ReportReason, note: string) => void;
}) {
  const [reason, setReason] = useState<ReportReason>("fake");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="backdrop" data-testid="report-sheet" onClick={onCancel}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()}
      >
        {sent ? (
          <>
            <p className="eyebrow">Report sent</p>
            <h2 id="report-title">The team will review this.</h2>
            <p className="help">{name} won’t know it was you.</p>
            <button type="button" className="btn btn-clay" data-testid="report-done" onClick={onCancel}>
              Done
            </button>
          </>
        ) : (
          <>
            <p className="eyebrow">Report</p>
            <h2 id="report-title">What’s wrong with {name}’s profile?</h2>
            <fieldset className="choices">
              <legend className="sr">Reason</legend>
              {REPORT_REASONS.map((item) => (
                <label key={item.id} className={reason === item.id ? "choice selected" : "choice"}>
                  <input
                    type="radio"
                    name="report-reason"
                    value={item.id}
                    checked={reason === item.id}
                    onChange={() => setReason(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              <span>Anything else? Optional</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={280}
                rows={3}
                placeholder="A short note helps the review"
                data-testid="report-note"
              />
            </label>
            <div className="stack">
              <button
                type="button"
                className="btn btn-clay"
                data-testid="send-report"
                onClick={() => {
                  onSend(reason, note);
                  setSent(true);
                }}
              >
                Send report
              </button>
              <button type="button" className="btn btn-ghost" onClick={onCancel}>
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function BlockSheet({
  name,
  onCancel,
  onBlock,
}: {
  name: string;
  onCancel: () => void;
  onBlock: () => void;
}) {
  return (
    <div className="backdrop" data-testid="block-sheet" onClick={onCancel}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-title"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="eyebrow">Block</p>
        <h2 id="block-title">Block {name}?</h2>
        <p className="help">
          They leave Discover, your matches and your chats straight away. You can unblock them in Settings. They are not
          told.
        </p>
        <div className="stack">
          <button type="button" className="btn btn-clay" data-testid="confirm-block" onClick={onBlock}>
            Block {name}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
