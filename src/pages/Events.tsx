import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useTitle } from "../lib/useTitle";

type EventRow = {
  id: string;
  title: string;
  town: string;
  venue: string;
  starts_on: string;
  partLabel: string;
  kindLabel: string;
  capacity: number;
  going: number;
  mine: boolean;
  full: boolean;
  status: string;
  guidance: string;
};

export function Events() {
  useTitle("Meet-ups");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  function load() {
    void api<{ events: EventRow[] }>("/api/events").then((data) => setEvents(data.events.filter((event) => event.status === "open")));
  }

  useEffect(load, []);

  async function rsvp(id: string, going: boolean) {
    setMessage(null);
    try {
      if (going) await api(`/api/events/${id}/rsvp`, { method: "DELETE" });
      else await api(`/api/events/${id}/rsvp`, { method: "POST" });
      load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "We couldn’t save that.");
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Meet-ups</span>
      </header>
      <div className="scroll list-page">
        <p className="eyebrow">Fireside Social</p>
        <h1 className="display small">Out in Kent, together.</h1>
        <p className="help">Coffee mornings, quizzes, walks and speed dating. Public venues only. This list is created by the team — it isn’t a live booking service.</p>
        {message && <p className="note warn">{message}</p>}
        {events.length === 0 && <p className="demo-note">No meet-ups announced yet.</p>}
        <ul className="people">
          {events.map((event) => (
            <li key={event.id}>
              <article className="report-card">
                <p className="eyebrow">{event.kindLabel}</p>
                <strong>{event.title}</strong>
                <p>
                  {event.venue}, {event.town}
                </p>
                <p>
                  {event.starts_on} · {event.partLabel} · {event.going}/{event.capacity}
                </p>
                <p className="help">{event.guidance}</p>
                <button type="button" className="btn btn-line" disabled={!event.mine && event.full} onClick={() => void rsvp(event.id, event.mine)}>
                  {event.mine ? "Cancel my place" : event.full ? "Full" : "I’ll come"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void api(`/api/events/${event.id}/report`, { method: "POST", body: JSON.stringify({ reason: "other", note: "Something felt off." }) }).then(() => setMessage("Report received. The organiser isn’t told it was you."))}
                >
                  Report this event
                </button>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
