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
  age: number;
  reason: string;
  note: string;
  status: string;
  at: number;
};

type VideoRow = { id: string; name: string; town: string; seconds: number; url: string };

type Stats = {
  members: number;
  liveProfiles: number;
  pendingVideos: number;
  matches: number;
  messages: number;
  openReports: number;
  autoApprove: boolean;
};

export function Moderation() {
  const { me } = useApp();
  useTitle("Reports");
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [nextStats, nextReports, nextVideos] = await Promise.all([
      api<Stats>("/api/admin/stats"),
      api<{ reports: ReportRow[] }>("/api/admin/reports"),
      api<{ videos: VideoRow[] }>("/api/admin/videos"),
    ]);
    setStats(nextStats);
    setReports(nextReports.reports);
    setVideos(nextVideos.videos);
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

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Reports</span>
      </header>
      <div className="scroll list-page" data-testid="moderation">
        <p className="eyebrow">For the founder</p>
        <h1 className="display small">Moderation</h1>
        {error && <p className="note warn">{error}</p>}
        {stats && (
          <div className="stats" data-testid="admin-stats">
            <span>{stats.members} members</span>
            <span>{stats.matches} matches</span>
            <span>{stats.messages} messages</span>
            <span>{stats.openReports} open reports</span>
          </div>
        )}
        <h2 className="section-title">Intros waiting</h2>
        {videos.length === 0 && <p className="demo-note">No intros waiting.</p>}
        <ul className="people">
          {videos.map((video) => (
            <li key={video.id}>
              <article className="report-card">
                <strong>{video.name}</strong>
                <p>
                  {video.town} · {video.seconds}s
                </p>
                <video src={video.url} controls playsInline className="review-video small-video" />
                <div className="nudge-actions">
                  <button type="button" className="btn btn-line" onClick={() => void api(`/api/admin/videos/${video.id}/reject`, { method: "POST" }).then(load)}>
                    Reject
                  </button>
                  <button type="button" className="btn btn-clay" data-testid={`approve-${video.id}`} onClick={() => void api(`/api/admin/videos/${video.id}/approve`, { method: "POST" }).then(load)}>
                    Approve
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
        <h2 className="section-title">Reports</h2>
        {reports.length === 0 && <p className="demo-note">No reports yet.</p>}
        <ul className="people">
          {reports.map((report) => (
            <li key={report.id}>
              <article className="report-card">
                <p className="person-line">
                  <strong>{report.name}</strong>
                  <time>{formatWhen(report.at)}</time>
                </p>
                <p>
                  {report.age} · {report.town}
                </p>
                <p className="report-reason">{reportReasonLabel(report.reason)}</p>
                {report.note && <p className="help">{report.note}</p>}
                {report.status === "open" ? (
                  <div className="nudge-actions">
                    <button type="button" className="btn btn-line" onClick={() => void api(`/api/admin/reports/${report.id}/dismiss`, { method: "POST" }).then(load)}>
                      Dismiss
                    </button>
                    <button type="button" className="btn btn-clay" data-testid={`suspend-${report.profileId}`} onClick={() => void api(`/api/admin/reports/${report.id}/suspend`, { method: "POST" }).then(load)}>
                      Suspend
                    </button>
                  </div>
                ) : (
                  <p className="eyebrow">{report.status === "suspended" ? "Profile suspended" : "Dismissed"}</p>
                )}
              </article>
            </li>
          ))}
        </ul>
        {stats && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void api("/api/admin/settings/auto-approve", { method: "POST", body: JSON.stringify({ enabled: !stats.autoApprove }) }).then(load)}
          >
            {stats.autoApprove ? "Auto-approve is on" : "Auto-approve is off"}
          </button>
        )}
      </div>
    </div>
  );
}
