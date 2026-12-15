import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";

const tips = [
  { title: "Meet in public", body: "For a first meeting, pick a café, a pub or a park in the daytime. Keep the plan somewhere busy." },
  { title: "Tell a friend", body: "Share who you’re meeting, where, and when you expect to be home. A quick text when you arrive is enough." },
  { title: "Never send money", body: "Nobody on Fireside should ask you for money, vouchers or help with a bill. That is a reason to report them." },
];

export function Safety() {
  useTitle("Safety");
  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">Safety</span>
      </header>
      <div className="scroll membership" data-testid="safety-centre">
        <p className="eyebrow">Safety centre</p>
        <h1 className="display small">Look after yourself.</h1>
        <p className="lede tight">A few habits that matter more than any badge.</p>
        {tips.map((tip) => (
          <section className="feature" key={tip.title}>
            <h2>{tip.title}</h2>
            <p>{tip.body}</p>
          </section>
        ))}
        <section className="feature">
          <h2>Sharing a plan</h2>
          <p>
            When you confirm a date, copy a note for someone you trust and send it yourself. Fireside does not text them, track your location, or watch the evening. A check-in afterwards is a reminder for you, not an emergency service. If you are in danger, call 999.
          </p>
        </section>
        <section className="feature">
          <h2>How reporting works</h2>
          <p>
            Report on a profile or in a chat. Choose a reason, add a note if you want, and send it. The team reviews
            it. The person is not told who reported them. If you also block them, they disappear from your Discover,
            matches and chats immediately.
          </p>
        </section>
        <section className="feature">
          <h2>Intro videos</h2>
          <p>
            Every intro is recorded live in the app. Videos are checked before they go live, so a profile you can
            browse has already passed that look.
          </p>
        </section>
      </div>
    </div>
  );
}
