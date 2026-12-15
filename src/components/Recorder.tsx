import { useEffect, useRef, useState } from "react";
import { MAX_INTRO_SECONDS, MIN_INTRO_SECONDS } from "../data/content";
import { clock } from "../lib/format";

type Phase = "live" | "countdown" | "recording" | "review";

function chooseMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function cameraMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Fireside needs the camera on this phone. Allow camera access in the browser, then try again. Intros are recorded live — there is nothing to upload.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "This device doesn't have a camera we can use. A Fireside intro is recorded live, so you'll need a phone with a camera.";
  }
  return "We couldn't open the camera. Try again in a moment. Intros have to be recorded live in the app.";
}

export function Recorder({
  name,
  town,
  saving,
  onSaved,
}: {
  name: string;
  town: string;
  saving?: boolean;
  onSaved: (blob: Blob, seconds: number) => void;
}) {
  const previewRef = useRef<HTMLVideoElement>(null);
  const reviewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number>(0);
  const startRef = useRef(0);
  const [phase, setPhase] = useState<Phase>("live");
  const [count, setCount] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [silent, setSilent] = useState(false);
  const [take, setTake] = useState<{ blob: Blob; seconds: number; url: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    async function open() {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setError("Open Fireside in Safari or Chrome on your phone to record. The camera is only available on a secure page.");
        return;
      }
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user" },
            audio: true,
          });
        } catch (err) {
          if (err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError")) throw err;
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user" },
            audio: false,
          });
          if (!cancelled) setSilent(true);
        }
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (previewRef.current) previewRef.current.srcObject = stream;
      } catch (err) {
        if (!cancelled) setError(cameraMessage(err));
      }
    }

    void open();
    return () => {
      cancelled = true;
      window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    return () => {
      if (take?.url) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  useEffect(() => {
    if (phase === "review") return;
    const video = previewRef.current;
    const stream = streamRef.current;
    if (video && stream) video.srcObject = stream;
  }, [phase, attempt]);

  useEffect(() => {
    if (phase !== "countdown") return;
    let current = 3;
    setCount(3);
    const id = window.setInterval(() => {
      current -= 1;
      if (current <= 0) {
        window.clearInterval(id);
        beginRecording();
        return;
      }
      setCount(current);
    }, 700);
    return () => window.clearInterval(id);
    // The countdown should call the recorder that exists for this visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function beginRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    const mime = chooseMime();
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      setError("This browser couldn't start a recording. Try Safari or Chrome on your phone.");
      setPhase("live");
      return;
    }
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      window.clearInterval(timerRef.current);
      const seconds = (Date.now() - startRef.current) / 1000;
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      setElapsed(seconds);
      setTake({ blob, seconds, url });
      setPhase("review");
    };
    recRef.current = recorder;
    startRef.current = Date.now();
    setElapsed(0);
    recorder.start(200);
    setPhase("recording");
    timerRef.current = window.setInterval(() => {
      const seconds = (Date.now() - startRef.current) / 1000;
      setElapsed(seconds);
      if (seconds >= MAX_INTRO_SECONDS) stopRecording();
    }, 100);
  }

  function stopRecording() {
    window.clearInterval(timerRef.current);
    const recorder = recRef.current;
    if (recorder && recorder.state === "recording") recorder.stop();
  }

  function retake() {
    if (take?.url) URL.revokeObjectURL(take.url);
    setTake(null);
    setElapsed(0);
    setPhase("live");
    if (previewRef.current && streamRef.current) previewRef.current.srcObject = streamRef.current;
  }

  const longEnough = (take?.seconds ?? 0) >= MIN_INTRO_SECONDS - 0.25;
  const ring = 2 * Math.PI * 46;
  const progress = Math.min(1, elapsed / MAX_INTRO_SECONDS);

  return (
    <div className="recorder" data-testid="recorder">
      <div className="video-stage recorder-stage">
        {phase === "review" && take ? (
          <video ref={reviewRef} src={take.url} playsInline controls className="review-video" />
        ) : (
          <video ref={previewRef} autoPlay muted playsInline className="review-video" />
        )}
        {phase === "countdown" && <div className="count-overlay">{count}</div>}
        {phase === "recording" && (
          <div className="rec-flag">
            <span className="rec-dot" /> Recording
          </div>
        )}
      </div>

      {error && (
        <div className="note warn" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-line" onClick={() => setAttempt((value) => value + 1)}>
            Try the camera again
          </button>
        </div>
      )}

      {!error && phase === "live" && (
        <>
          <p className="help">
            Look at the camera. Say hello, that you're in {town || "Kent"}, and what you're hoping for. About 10 to 15
            seconds. {name ? `You could start with “Hi, I'm ${name}.”` : ""}
          </p>
          {silent && <p className="help">No microphone was found, so this take will be silent. The picture still counts.</p>}
          <button type="button" className="record-btn" data-testid="record" onClick={() => setPhase("countdown")}>
            Record
          </button>
        </>
      )}

      {phase === "countdown" && <p className="help center">Get comfortable. Recording starts in a moment.</p>}

      {phase === "recording" && (
        <div className="record-row">
          <div className="record-orb">
            <svg className="ring" viewBox="0 0 110 110" aria-hidden="true">
              <circle cx="55" cy="55" r="46" className="ring-track" />
              <circle
                cx="55"
                cy="55"
                r="46"
                className="ring-value"
                strokeDasharray={ring}
                strokeDashoffset={ring * (1 - progress)}
              />
            </svg>
            <button type="button" className="record-btn stop" data-testid="stop-record" onClick={stopRecording}>
              Stop
            </button>
          </div>
          <p className="timer" aria-live="polite">
            {clock(elapsed)} / {clock(MAX_INTRO_SECONDS)}
          </p>
          <p className="help center">
            {elapsed < MIN_INTRO_SECONDS ? "Keep going — at least 10 seconds." : "That's enough, or carry on to 15."}
          </p>
        </div>
      )}

      {phase === "review" && take && (
        <div className="review-actions">
          {longEnough ? (
            <p className="help">Watch it back. If it sounds like you, use it. If not, record another.</p>
          ) : (
            <p className="note warn" role="status">
              That's a little short ({clock(take.seconds)}). Intros are about 10 to 15 seconds — say hello, where you
              are, and what you're hoping for.
            </p>
          )}
          <div className="stack">
            {longEnough && (
              <button
                type="button"
                className="btn btn-clay"
                data-testid="use-intro"
                disabled={saving}
                onClick={() => onSaved(take.blob, Math.round(take.seconds))}
              >
                {saving ? "Saving…" : "Use this intro"}
              </button>
            )}
            <button type="button" className="btn btn-line" onClick={retake}>
              Record again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
