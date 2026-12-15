import { useEffect, useState } from "react";
import { INTRO_SECONDS } from "../data/content";
import { firstName } from "../data/profiles";
import { clock } from "../lib/format";
import type { Profile } from "../types";
import { PauseIcon, PlayIcon } from "./Mark";
import { Portrait } from "./Portrait";
import { IdBadge, VerifiedBadge } from "./VerifiedBadge";

export function SampleVideo({ profile }: { profile: Profile }) {
  if (profile.videoUrl && profile.intro.length === 0) return <RecordedVideo profile={profile} />;
  return <IllustratedVideo profile={profile} />;
}

function RecordedVideo({ profile }: { profile: Profile }) {
  return (
    <div className="video-stage" data-testid="sample-video">
      <video src={profile.videoUrl ?? ""} playsInline controls className="review-video" data-testid="profile-video" />
      <div className="video-top">
        <div className="badge-row">
          <VerifiedBadge />
          {profile.idVerified && <IdBadge />}
        </div>
      </div>
    </div>
  );
}

function IllustratedVideo({ profile }: { profile: Profile }) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const seconds = Math.min(INTRO_SECONDS, (now - start) / 1000);
      setElapsed(seconds);
      if (seconds >= INTRO_SECONDS) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const caption = [...profile.intro].reverse().find((line) => elapsed >= line.at)?.text ?? profile.intro[0]?.text;
  const finished = !playing && elapsed >= INTRO_SECONDS;
  const showCaption = playing || (elapsed > 0 && !finished);

  function toggle() {
    if (playing) {
      setPlaying(false);
      return;
    }
    setElapsed(0);
    setPlaying(true);
  }

  return (
    <div className="video-stage" data-testid="sample-video">
      <div className={playing ? "motion playing" : "motion"}>
        <Portrait profile={profile} />
      </div>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${(elapsed / INTRO_SECONDS) * 100}%` }} />
      </div>
      <div className="video-top">
        <div className="badge-row">
          <VerifiedBadge />
          {profile.idVerified && <IdBadge />}
          <span className="sample-chip">Sample</span>
        </div>
        <span className="clock">
          {clock(elapsed)} / {clock(INTRO_SECONDS)}
        </span>
      </div>
      {showCaption ? (
        <div className="caption-wrap">
          <p className="caption">{caption}</p>
          <button type="button" className="play-pill" onClick={toggle}>
            {playing ? <PauseIcon /> : <PlayIcon />}
            {playing ? "Pause" : "Play"}
          </button>
        </div>
      ) : (
        <div className="scrim">
          <button type="button" className="play-pill" onClick={toggle}>
            <PlayIcon />
            {finished ? "Replay intro" : "Play intro"}
          </button>
          <h2>
            {profile.name}, {profile.age}
          </h2>
          <p>{profile.town}</p>
          {profile.likesYou && <p className="open-line">If you like {firstName(profile.name)} back, it’s a match.</p>}
        </div>
      )}
    </div>
  );
}
