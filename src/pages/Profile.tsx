import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { InterestPicker } from "../components/InterestPicker";
import { Recorder } from "../components/Recorder";
import { IdBadge, VerifiedBadge } from "../components/VerifiedBadge";
import { PRICE } from "../data/content";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Profile() {
  const { me, uploadVideo, uploadVoice, saveDetails, saveAbout, logout } = useApp();
  const navigate = useNavigate();
  useTitle("You");
  const [retake, setRetake] = useState(false);
  const [saving, setSaving] = useState(false);
  const [story, setStory] = useState(me?.details?.story ?? "");
  const [interests, setInterests] = useState(me?.interests ?? []);
  const [saved, setSaved] = useState("");
  useEffect(() => {
    setStory(me?.details?.story ?? "");
    setInterests(me?.interests ?? []);
  }, [me?.details?.story, me?.interests]);

  if (!me) return null;

  async function onSaved(blob: Blob, seconds: number) {
    setSaving(true);
    await uploadVideo(blob, seconds);
    setSaving(false);
    setRetake(false);
  }

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="top-title">You</h1>
      </header>
      <div className="scroll profile">
        {retake ? (
          <Recorder name={me.name} town={me.town} saving={saving} onSaved={(blob, seconds) => void onSaved(blob, seconds)} />
        ) : (
          <div className="video-stage recorder-stage">
            {me.videoUrl ? (
              <video src={me.videoUrl} playsInline controls className="review-video" data-testid="own-video" />
            ) : (
              <p className="help">Record your intro to appear in Discover.</p>
            )}
          </div>
        )}
        {!retake && (
          <>
            <div className="who">
              <div className="badge-row">
                <VerifiedBadge />
                {me.idVerified && <IdBadge />}
              </div>
              <h2 data-testid="profile-name">
                {me.name}, {me.age}
              </h2>
              <p>{me.town}</p>
            </div>
            {me.prompts.map((prompt) => (
              <figure className="prompt-block" key={prompt.question}>
                <figcaption>{prompt.question}</figcaption>
                <blockquote>{prompt.answer}</blockquote>
              </figure>
            ))}
            {me.voiceUrl && <audio src={me.voiceUrl} controls preload="none" />}
            <label className="field">
              <span>A short story, if you want one</span>
              <textarea
                value={story}
                maxLength={280}
                rows={3}
                onChange={(event) => {
                  const value = event.target.value;
                  setStory(value);
                  window.clearTimeout(Number(saved));
                  const timer = window.setTimeout(() => {
                    void saveDetails({ story: value });
                  }, 700);
                  setSaved(String(timer));
                }}
              />
            </label>
            <p className="help">This saves itself. Humour is welcome. Leave out children’s names and schools.</p>
            <button
              type="button"
              className="btn btn-line"
              onClick={() => void recordVoiceIntro(uploadVoice)}
            >
              Record a voice intro
            </button>
            <h2 className="section-title">Interests</h2>
            <p className="help">Change these any time. Five is enough. Fifteen is the most.</p>
            <InterestPicker
              selected={interests}
              onChange={(next) => {
                setInterests(next);
                if (next.length >= 5 && me.prompts.length >= 2) void saveAbout(me.prompts, next);
              }}
            />
            <Link to="/events" className="row-link">
              <span>Meet-ups</span>
              <strong>Kent events</strong>
            </Link>
            <Link to="/feedback" className="row-link">
              <span>Feedback</span>
              <strong>Tell us how it feels</strong>
            </Link>
            <Link to="/passed" className="row-link">
              <span>Second Spark</span>
              <strong>People you passed</strong>
            </Link>
            <Link to="/safety" className="row-link">
              <span>Safety centre</span>
              <strong>Tips and reporting</strong>
            </Link>
            <Link to="/settings" className="row-link">
              <span>Settings</span>
              <strong>Blocked people</strong>
            </Link>
            <Link to="/verify" className="row-link">
              <span>ID check</span>
              <strong>{me.idVerified ? "Preview mark, not a real check" : "Optional, not live"}</strong>
            </Link>
            {me.role === "admin" && (
              <Link to="/moderation" className="row-link">
                <span>Review reports</span>
                <strong>Founder</strong>
              </Link>
            )}
            <Link to="/membership" className="row-link">
              <span>Membership</span>
              <strong>{me.member ? "Joined · preview" : `${PRICE}/month`}</strong>
            </Link>
            <button type="button" className="btn btn-line" onClick={() => setRetake(true)}>
              Record your intro again
            </button>
          </>
        )}
        {retake && (
          <button type="button" className="btn btn-ghost" onClick={() => setRetake(false)}>
            Cancel
          </button>
        )}

        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            void logout().then(() => navigate("/"));
          }}
        >
          Log out
        </button>
      </div>
    </div>
  );
}

async function recordVoiceIntro(uploadVoice: (blob: Blob, seconds: number) => Promise<void>) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const started = Date.now();
  const blob = await new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    };
    recorder.start();
    window.setTimeout(() => recorder.stop(), 8000);
  });
  const seconds = Math.max(3, Math.round((Date.now() - started) / 1000));
  await uploadVoice(blob, seconds);
}
