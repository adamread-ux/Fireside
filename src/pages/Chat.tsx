import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CloseSheet } from "../components/CloseSheet";
import { BlockSheet, ReportSheet } from "../components/ReportSheet";
import { IdBadge, VerifiedBadge } from "../components/VerifiedBadge";
import { firstName } from "../data/profiles";
import { api } from "../lib/api";
import { formatMessageTime } from "../lib/format";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Chat() {
  const { id = "" } = useParams();
  const { me, threads, send, closeChat, stillKeen, markRead, loadChat, reportPerson, blockPerson } = useApp();
  const navigate = useNavigate();
  const thread = threads.find((item) => item.id === id);
  const profile = thread?.profile;
  const [draft, setDraft] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [sheet, setSheet] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const closeSheet = useCallback(() => setSheet(false), []);
  useTitle(profile?.name ?? "Chat");

  useEffect(() => {
    void loadChat(id);
    void markRead(id);
    void api<{ suggestions: string[] }>(`/api/chats/${id}/icebreakers`)
      .then((data) => setIdeas(data.suggestions))
      .catch(() => setIdeas([]));
    const timer = window.setInterval(() => void loadChat(id), 3000);
    return () => window.clearInterval(timer);
    // Poll this match while the screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages.length, thread?.closed, sheet]);

  if (!profile || !thread) {
    return (
      <div className="page">
        <div className="scroll empty">
          <h1 className="display small">That chat isn’t here.</h1>
          <Link className="btn btn-line" to="/chats">
            Back to chats
          </Link>
        </div>
      </div>
    );
  }

  const nudge = thread.nudge;
  const days = thread.quietDays;

  function submit(event: FormEvent) {
    event.preventDefault();
    send(id, draft);
    setDraft("");
  }

  return (
    <div className="page chat-page">
      <header className="chat-head">
        <Link to="/chats" className="back">
          Chats
        </Link>
        <div className="chat-who">
          <strong>{profile.name}</strong>
          <span>
            {profile.age} · {profile.town}
          </span>
          <span className="badge-row">
            <VerifiedBadge />
            {profile.idVerified && <IdBadge />}
          </span>
        </div>
      </header>
      <div className="safety-row chat-safety">
        <button type="button" data-testid="report" onClick={() => setReportOpen(true)}>
          Report
        </button>
        <button type="button" data-testid="block" onClick={() => setBlockOpen(true)}>
          Block
        </button>
      </div>

      <div className="scroll chat-log">
        {profile.isSample && (
          <p className="demo-note">Sample profile. The Video verified badge is what a live intro earns.</p>
        )}
        {thread.messages.map((message) => (
          <div key={message.id} className={message.from === "me" ? "bubble mine" : "bubble theirs"}>
            {message.held ? <p>A photo or video is hidden until you’ve both allowed them in this chat.</p> : <p>{message.text}</p>}
            {message.cautionNote && <p className="help">{message.cautionNote}</p>}
            {message.delivery && <p className="help">{message.delivery === "read" ? "Read" : "Sent"}</p>}
            <time>{formatMessageTime(message.at)}</time>
          </div>
        ))}
        {thread.closed && (
          <article className="closed-card" data-testid="closed-note">
            <p className="eyebrow">{thread.closed.by === "me" ? "You closed this chat" : `${profile.name} closed this chat`}</p>
            <p className="closed-text">{thread.closed.text}</p>
            <p className="closed-foot">
              {thread.closed.by === "me"
                ? `${firstName(profile.name)} will see your note, and that this conversation has ended.`
                : "A clear answer, so you’re not left wondering."}
            </p>
          </article>
        )}
        <div ref={endRef} />
      </div>

      {!thread.closed && (
        <div className="chat-dock">
          {nudge ? (
            <div className="nudge" data-testid="nudge">
              <p className="eyebrow">It’s been {days} days since {firstName(profile.name)} wrote</p>
              <p className="nudge-title">Still keen, or not feeling it?</p>
              <div className="nudge-actions">
                <button
                  type="button"
                  className="btn btn-line"
                  data-testid="still-keen"
                  onClick={() => (me?.idVerified ? stillKeen(id) : navigate("/verify"))}
                >
                  Still keen
                </button>
                <button type="button" className="btn btn-soft" data-testid="not-feeling-it" onClick={() => setSheet(true)}>
                  Not feeling it
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-soft" data-testid="not-feeling-it" onClick={() => setSheet(true)}>
              Not feeling it
            </button>
          )}
          {ideas.length > 0 && (
            <div className="ideas" aria-label="Suggestions you can edit. Nothing is sent until you press Send.">
              {ideas.map((idea) => (
                <button type="button" key={idea} className="chip press" onClick={() => setDraft(idea)}>
                  {idea}
                </button>
              ))}
            </div>
          )}
          {!me?.idVerified && <p className="help">The ID check is optional and not live. You can still write here.</p>}
          <form className="composer" onSubmit={submit}>
            <label className="sr" htmlFor="message">
              Message
            </label>
            <input
              id="message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message"
              maxLength={500}
              autoComplete="off"
            />
            <button type="submit" className="send" disabled={!draft.trim()}>
              Send
            </button>
          </form>
        </div>
      )}

      {reportOpen && (
        <ReportSheet
          name={firstName(profile.name)}
          onCancel={() => setReportOpen(false)}
          onSend={(reason, note) => reportPerson(profile.id, reason, note)}
        />
      )}
      {blockOpen && (
        <BlockSheet
          name={firstName(profile.name)}
          onCancel={() => setBlockOpen(false)}
          onBlock={() => {
            blockPerson(profile.id);
            navigate("/chats");
          }}
        />
      )}

      {sheet && (
        <CloseSheet
          name={firstName(profile.name)}
          onCancel={closeSheet}
          onSend={(text) => {
            closeChat(id, text);
            setSheet(false);
          }}
        />
      )}
    </div>
  );
}
