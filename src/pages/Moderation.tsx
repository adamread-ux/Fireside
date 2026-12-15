import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { reportReasonLabel } from "../data/content";
import { api } from "../lib/api";
import { formatWhen } from "../lib/format";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

type ReportRow = {
  id: string;
  profileId: string;
  name: string;
  town: string;
  age: number | null;
  reason: string;
  note: string;
  status: string;
  targetKind?: string;
  at: number;
};

type VideoRow = { id: string; name: string; town: string; seconds: number; url: string };

type Stats = {
  members: number;
  samples: number;
  dau: number;
  mau: number;
  areas: { town: string; n: number }[];
  verification: { videoApproved: number; idMarked: number; selfieStub: number; note: string };
  profileCompletion: { withPromptsAndInterests: number; withIntention: number; withVideo: number; members: number };
  matches: number;
  messages: number;
  membersWithMatch: number;
  matchRate: number;
  conversations: number;
  conversationRate: number;
  confirmedDates: number;
  membership: { launchFree: number; founding: number; cancelled: number };
  cancellationReasons: { reason: string; n: number }[];
  retention: { cohort: number; active: number; note: string };
  openReports: number;
  openFlags: number;
  feedback: { category: string; n: number }[];
  errors24h: number;
  pendingVideos: number;
  autoApprove: boolean;
  revenue: { collected: string; note: string };
  interestOverlap?: number;
};

type FlagRow = { id: string; name: string | null; kind: string; detail: string; status: string; created_at: number };

export function Moderation() {
  const { me } = useApp();
  useTitle("Dashboard");
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [themes, setThemes] = useState<{ category: string; n: number }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [overlap, setOverlap] = useState("3");

  async function load() {
    const [nextStats, nextReports, nextVideos, nextFlags, nextFeedback] = await Promise.all([
      api<Stats>("/api/admin/stats"),
      api<{ reports: ReportRow[] }>("/api/admin/reports"),
      api<{ videos: VideoRow[] }>("/api/admin/videos"),
      api<{ flags: FlagRow[] }>("/api/admin/flags"),
      api<{ themes: { category: string; n: number }[] }>("/api/admin/feedback"),
    ]);
    setStats(nextStats);
    setReports(nextReports.reports);
    setVideos(nextVideos.videos);
    setFlags(nextFlags.flags.filter((flag) => flag.status === "open"));
    setThemes(nextFeedback.themes);
    if (nextStats.interestOverlap != null) setOverlap(String(nextStats.interestOverlap));
  }

  useEffect(() => {
    if (me?.role !== "admin") return;
    void load().catch((err: Error) => setError(err.message));
  }, [me?.role]);

  if (me?.role !== "admin") {
    return (
      <div className="page">
        <div className="scroll empty">
          <h1 className="display small">Founder only</h1>
          <Link className="btn btn-line" to="/profile">
            Back to you
          </Link>
        </div>
      </div>
    );
  }

  const percent = (value: number) => `${Math.round(value * 100)}%`;

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Dashboard</span>
      </header>
      <div className="scroll list-page" data-testid="moderation">
        <p className="eyebrow">For the founder</p>
        <h1 className="display small">How Fireside is doing</h1>
        <p className="help">Connections, dates and safety. Not time spent in the app. Every action here is written to the audit log.</p>
        {error && <p className="note warn">{error}</p>}
        {!stats && <div className="skeleton tall" aria-hidden="true" />}
        {stats && (
          <>
            <div className="metric-grid" data-testid="admin-stats">
              <article><strong>{stats.members}</strong><span>Real members</span></article>
              <article><strong>{stats.dau}</strong><span>Active today</span></article>
              <article><strong>{stats.mau}</strong><span>Active this month</span></article>
              <article><strong>{stats.membersWithMatch}</strong><span>People with a match</span></article>
              <article><strong>{percent(stats.matchRate)}</strong><span>Match rate</span></article>
              <article><strong>{percent(stats.conversationRate)}</strong><span>Chats with a reply</span></article>
              <article><strong>{stats.confirmedDates}</strong><span>Confirmed dates</span></article>
              <article><strong>{stats.openReports}</strong><span>Open reports</span></article>
              <article><strong>{stats.openFlags}</strong><span>Suspicious accounts</span></article>
              <article><strong>{stats.errors24h}</strong><span>Errors, last day</span></article>
              <article><strong>{stats.revenue.collected}</strong><span>Taken. Payments are off.</span></article>
              <article><strong>{stats.membership.cancelled}</strong><span>Cancellations</span></article>
            </div>
            <p className="help">{stats.verification.note} Video intros approved: {stats.verification.videoApproved}. ID preview marks: {stats.verification.idMarked}. Selfie preview marks: {stats.verification.selfieStub}.</p>
            <p className="help">
              Profiles with prompts and interests: {stats.profileCompletion.withPromptsAndInterests}. With an intention: {stats.profileCompletion.withIntention}. With a live intro: {stats.profileCompletion.withVideo}.
            </p>
            <p className="help">{stats.retention.note || `${stats.retention.active} of ${stats.retention.cohort} members who joined over a week ago were active this week.`}</p>
            <h2 className="section-title">Where people are</h2>
            <ul className="people">
              {stats.areas.map((area) => (
                <li key={area.town}><span>{area.town}</span> <strong>{area.n}</strong></li>
              ))}
            </ul>
            <h2 className="section-title">Why people cancelled</h2>
            {stats.cancellationReasons.length === 0 && <p className="demo-note">No reasons yet.</p>}
            <ul className="people">
              {stats.cancellationReasons.map((reason) => (
                <li key={reason.reason}><span>{reason.reason}</span> <strong>{reason.n}</strong></li>
              ))}
            </ul>
            <h2 className="section-title">What people tell us</h2>
            {themes.length === 0 && <p className="demo-note">No feedback yet.</p>}
            <ul className="people">
              {themes.map((theme) => (
                <li key={theme.category}><span>{theme.category}</span> <strong>{theme.n}</strong></li>
              ))}
            </ul>
          </>
        )}
        <h2 className="section-title">Shared interests</h2>
        <p className="help">Today’s Spark only shows someone when you share at least this many interests. Members can set their own number. Dealbreakers still come first.</p>
        <label className="field">
          <span>Usual number in common</span>
          <input
            data-testid="admin-interest-overlap"
            type="number"
            min={0}
            max={15}
            value={overlap}
            onChange={(event) => setOverlap(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-clay"
          onClick={() => void api("/api/admin/settings", { method: "POST", body: JSON.stringify({ key: "interest_overlap", value: overlap }) }).then(load)}
        >
          Save the usual number
        </button>
        <h2 className="section-title">Suspicious accounts</h2>
        {flags.length === 0 && <p className="demo-note">Nothing flagged.</p>}
        <ul className="people">
          {flags.map((flag) => (
            <li key={flag.id}>
              <article className="report-card">
                <strong>{flag.name || "Member"}</strong>
                <p>{flag.kind}</p>
                <p className="help">{flag.detail}</p>
                <button type="button" className="btn btn-line" onClick={() => void api(`/api/admin/flags/${flag.id}/dismiss`, { method: "POST" }).then(load)}>
                  Dismiss
                </button>
              </article>
            </li>
          ))}
        </ul>
        <h2 className="section-title">Intros waiting</h2>
        {videos.length === 0 && <p className="demo-note">No intros waiting.</p>}
        <ul className="people">
          {videos.map((video) => (
            <li key={video.id}>
              <article className="report-card">
                <strong>{video.name}</strong>
                <p>{video.town} · {video.seconds}s</p>
                <video src={video.url} controls playsInline className="review-video small-video" />
                <div className="nudge-actions">
                  <button type="button" className="btn btn-line" onClick={() => void api(`/api/admin/videos/${video.id}/reject`, { method: "POST" }).then(load)}>Reject</button>
                  <button type="button" className="btn btn-clay" onClick={() => void api(`/api/admin/videos/${video.id}/approve`, { method: "POST" }).then(load)}>Approve</button>
                </div>
              </article>
            </li>
          ))}
        </ul>
        <h2 className="section-title">Moderation queue</h2>
        {reports.length === 0 && <p className="demo-note">No reports yet.</p>}
        <ul className="people">
          {reports.map((report) => (
            <li key={report.id}>
              <article className="report-card">
                <p className="person-line">
                  <strong>{report.name}</strong>
                  <time>{formatWhen(report.at)}</time>
                </p>
                <p>{report.targetKind === "event" ? "Event" : `${report.age ?? ""} · ${report.town}`}</p>
                <p>{reportReasonLabel(report.reason)}</p>
                {report.note && <p className="help">{report.note}</p>}
                {report.status === "open" ? (
                  <div className="nudge-actions">
                    <button type="button" className="btn btn-line" onClick={() => void api(`/api/admin/reports/${report.id}/dismiss`, { method: "POST" }).then(load)}>Dismiss</button>
                    <button type="button" className="btn btn-clay" onClick={() => void api(`/api/admin/reports/${report.id}/suspend`, { method: "POST" }).then(load)}>Suspend</button>
                  </div>
                ) : (
                  <p className="eyebrow">{report.status === "suspended" ? "Action taken" : "Dismissed"}</p>
                )}
              </article>
            </li>
          ))}
        </ul>
        {stats && (
          <button type="button" className="btn btn-ghost" onClick={() => void api("/api/admin/settings/auto-approve", { method: "POST", body: JSON.stringify({ enabled: !stats.autoApprove }) }).then(load)}>
            {stats.autoApprove ? "Auto-approve is on" : "Auto-approve is off"}
          </button>
        )}
      </div>
    </div>
  );
}
