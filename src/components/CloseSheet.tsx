import { useEffect, useRef, useState } from "react";
import { CLOSE_NOTES } from "../data/content";

export function CloseSheet({
  name,
  onCancel,
  onSend,
}: {
  name: string;
  onCancel: () => void;
  onSend: (text: string) => void;
}) {
  const [choice, setChoice] = useState<string>(CLOSE_NOTES[0]);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="backdrop" data-testid="close-sheet" onClick={onCancel}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-title"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="eyebrow">Not feeling it</p>
        <h2 id="close-title">Send {name} a clear, kind note</h2>
        <p className="help">
          They'll see the message you pick, and a notice that this chat has closed. No vanishing, and nothing unkind.
        </p>
        <fieldset className="choices">
          <legend className="sr">Choose a note</legend>
          {CLOSE_NOTES.map((note, index) => (
            <label key={note} className={choice === note ? "choice selected" : "choice"}>
              <input
                ref={index === 0 ? firstRef : undefined}
                type="radio"
                name="close-note"
                value={note}
                checked={choice === note}
                onChange={() => setChoice(note)}
              />
              <span>{note}</span>
            </label>
          ))}
        </fieldset>
        <div className="stack">
          <button type="button" className="btn btn-clay" data-testid="send-close" onClick={() => onSend(choice)}>
            Send and close
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Keep chatting
          </button>
        </div>
      </div>
    </div>
  );
}
