import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { REACTIONS, SHARED_QUESTIONS } from "../../shared/copy";
import { CloseSheet } from "../components/CloseSheet";
import { BlockSheet, ReportSheet } from "../components/ReportSheet";
import { IdBadge, VerifiedBadge } from "../components/VerifiedBadge";
import { firstName } from "../data/profiles";
import { api } from "../lib/api";
import { formatMessageTime } from "../lib/format";
import { haptic } from "../lib/haptics";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

type Card = { id: string; prompt: string; mine: string; theirs: string; revealed: boolean };

export function Chat() {
  const { id = "" } = useParams();
  const { me, threads, send, editMessage, react, sendVoice, sendClip, allowMedia, closeChat, stillKeen, markRead, loadChat, reportPerson, blockPerson } = useApp();
  const navigate = useNavigate();
  const thread = threads.find((item) => item.id === id);
  const profile = thread?.profile;
  const [draft, setDraft] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [sheet, setSheet] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const closeSheet = useCallback(() => setSheet(false), []);
  useTitle(profile?.name ?? "Chat");

  useEffect(() => {
    void loadChat(id);
    void markRead(id);
    void api<{ suggestions: string[] }>(`/api/chats/${id}/icebreakers`).then((data) => setIdeas(data.suggestions)).catch(() => setIdeas([]));
    void api<{ cards: Card[] }>(`/api/chats/${id}/questions`).then((data) => setCards(data.cards)).catch(() => setCards([]));
    // loadChat identity changes every render; this should run when the chat id changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages.length, thread?.typing, thread?.closed]);

  useEffect(() => {
    if (!draft.trim() || me?.showTyping === false) return;
    const timer = window.setTimeout(() => {
      void api(`/api/chats/${id}/typing`, { method: "POST" }).catch(() => undefined);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, id, me?.showTyping]);

  if (!profile || !thread) {
    return (
      <div className="page">
        <div className="scroll empty">
          <div className="skeleton" />
          <h1 className="display small">Opening that chat…</h1>
          <Link className="btn btn-line" to="/chats">
            Back to chats
          </Link>
        </div>
      </div>
    );
  }

  const reply = thread.messages.find((message) => message.id === replyTo);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editing) {
        await editMessage(id, editing, draft);
        setEditing(null);
      } else {
        await send(id, draft, replyTo ?? undefined);
        setReplyTo(null);
        haptic(8);
      }
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn’t send. We’ll keep the text here.");
    }
  }

  async function recordVoice() {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Voice notes need the microphone on this phone.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      setRecording(false);
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      void sendVoice(id, blob).catch((err: Error) => setError(err.message));
    };
    recRef.current = recorder;
    recorder.start();
    setRecording(true);
    window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 20000);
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
        <button type="button" onClick={() => setReportOpen(true)}>
          Report
        </button>
        <button type="button" onClick={() => setBlockOpen(true)}>
          Block
        </button>
      </div>
      <div className="scroll chat-log">
        {profile.isSample && <p className="demo-note">Sample profile. The video badge is a real recording. The ID badge is only a preview.</p>}
        {cards.length > 0 && (
          <section className="question-card" aria-label="Shared questions">
            {cards.map((card) => (
              <article key={card.id}>
                <p className="eyebrow">A question for both of you</p>
                <p>{card.prompt}</p>
                <p className="help">{card.revealed ? `You: ${card.mine} · ${firstName(profile.name)}: ${card.theirs}` : card.mine ? "Waiting for their answer. Yours stays hidden." : "Answer when you’re ready. They won’t see it until they’ve answered too."}</p>
              </article>
            ))}
          </section>
        )}
        {thread.messages.map((message) => (
          <div key={message.id} className={message.from === "me" ? "bubble mine" : "bubble theirs"}>
            {message.replyTo && <p className="help">Replying to “{message.replyTo.text}”</p>}
            {message.held ? <p>A photo or video is hidden until you’ve both allowed them.</p> : message.kind === "voice" ? <p>Voice note</p> : <p>{message.text}</p>}
            {message.kind === "voice" && message.mediaUrl && <audio src={message.mediaUrl} controls preload="none" />}
            {message.kind === "video" && message.mediaUrl && <video src={message.mediaUrl} controls playsInline className="review-video" />}
            {message.cautionNote && <p className="help">{message.cautionNote}</p>}
            <div className="bubble-meta">
              <time>{formatMessageTime(message.at)}{message.editedAt ? " · edited" : ""}</time>
              {message.delivery && <span>{message.delivery === "read" ? "Read" : "Sent"}</span>}
            </div>
            {message.reactions && message.reactions.length > 0 && (
              <p className="reactions" aria-label="Reactions">
                {message.reactions.map((reaction) => (
                  <span key={reaction.emoji}>{reaction.emoji}</span>
                ))}
              </p>
            )}
            <div className="bubble-actions">
              <button type="button" onClick={() => setReplyTo(message.id)}>
                Reply
              </button>
              {REACTIONS.map((emoji) => (
                <button type="button" key={emoji} aria-label={`React with ${emoji}`} onClick={() => void react(id, message.id, emoji)}>
                  {emoji}
                </button>
              ))}
              {message.from === "me" && message.kind !== "voice" && Date.now() - message.at < 15 * 60 * 1000 && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(message.id);
                    setDraft(message.text);
                  }}
                >
                  Edit
                </button>
              )}
            </div>
          </div>
        ))}
        {thread.typing && <p className="help typing" aria-live="polite">{firstName(profile.name)} is writing…</p>}
        {thread.closed && (
          <article className="closed-card">
            <p className="eyebrow">{thread.closed.by === "me" ? "You closed this chat" : `${profile.name} closed this chat`}</p>
            <p>{thread.closed.text}</p>
          </article>
        )}
        <div ref={endRef} />
      </div>
      {!thread.closed && (
        <div className="chat-dock">
          {error && (
            <p className="note warn" role="alert">
              {error}
            </p>
          )}
          {thread.nudge && (
            <div className="nudge">
              <p className="nudge-title">Still keen, or not feeling it?</p>
              <div className="nudge-actions">
                <button type="button" className="btn btn-line" onClick={() => void stillKeen(id)}>
                  Still keen
                </button>
                <button type="button" className="btn btn-soft" onClick={() => setSheet(true)}>
                  Not feeling it
                </button>
              </div>
            </div>
          )}
          {!thread.nudge && (
            <button type="button" className="btn btn-soft" onClick={() => setSheet(true)}>
              Not feeling it
            </button>
          )}
          {ideas.length > 0 && !draft && (
            <div className="ideas">
              {ideas.map((idea) => (
                <button type="button" key={idea} className="chip press" onClick={() => setDraft(idea)}>
                  {idea}
                </button>
              ))}
            </div>
          )}
          {cards.length === 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                void api(`/api/chats/${id}/questions`, { method: "POST", body: JSON.stringify({ prompt: SHARED_QUESTIONS[0] }) }).then((data) => setCards((data as { cards: Card[] }).cards))
              }
            >
              Ask a question you both answer
            </button>
          )}
          {reply && (
            <p className="help">
              Replying to “{reply.text.slice(0, 80)}” <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
            </p>
          )}
          <form className="composer" onSubmit={(event) => void submit(event)}>
            <label className="sr" htmlFor="message">
              Message
            </label>
            <input id="message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={editing ? "Edit your message" : "Write a message"} maxLength={500} autoComplete="off" />
            <button type="button" className="send" aria-pressed={recording} onClick={() => void recordVoice()}>
              {recording ? "Stop" : "Voice"}
            </button>
            <button type="submit" className="send" disabled={!draft.trim()}>
              {editing ? "Save" : "Send"}
            </button>
          </form>
          <p className="help">
            {thread.mediaOptIn?.open
              ? "Photos and video are allowed in this chat."
              : "Photos and short video stay hidden until you’ve both allowed them."}{" "}
            {!thread.mediaOptIn?.mine && (
              <button type="button" onClick={() => void allowMedia(id)}>
                Allow photos and video
              </button>
            )}
            {thread.mediaOptIn?.open && (
              <button type="button" onClick={() => void recordClip(id, sendClip, setError)}>
                Record a short video
              </button>
            )}
          </p>
        </div>
      )}
      {reportOpen && <ReportSheet name={firstName(profile.name)} onCancel={() => setReportOpen(false)} onSend={(reason, note) => reportPerson(profile.id, reason, note)} />}
      {blockOpen && (
        <BlockSheet
          name={firstName(profile.name)}
          onCancel={() => setBlockOpen(false)}
          onBlock={() => {
            void blockPerson(profile.id);
            navigate("/chats");
          }}
        />
      )}
      {sheet && (
        <CloseSheet
          name={firstName(profile.name)}
          onCancel={closeSheet}
          onSend={(text) => {
            void closeChat(id, text);
            setSheet(false);
          }}
        />
      )}
    </div>
  );
}

async function recordClip(matchId: string, sendClip: (matchId: string, blob: Blob) => Promise<void>, setError: (value: string | null) => void) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
      };
      recorder.start();
      window.setTimeout(() => recorder.stop(), 4000);
    });
    await sendClip(matchId, blob);
  } catch (err) {
    setError(err instanceof Error ? err.message : "We couldn’t record that.");
  }
}
