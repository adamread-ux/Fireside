import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { useApp } from "./state/store";
import { Chat } from "./pages/Chat";
import { Chats } from "./pages/Chats";
import { Discover } from "./pages/Discover";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Matches } from "./pages/Matches";
import { Membership } from "./pages/Membership";
import { Moderation } from "./pages/Moderation";
import { Onboarding } from "./pages/Onboarding";
import { Profile } from "./pages/Profile";
import { Events } from "./pages/Events";
import { Feedback } from "./pages/Feedback";
import { More } from "./pages/More";
import { Passed } from "./pages/Passed";
import { Safety } from "./pages/Safety";
import { Settings } from "./pages/Settings";
import { Suspended } from "./pages/Suspended";
import { Verify } from "./pages/Verify";

function Boot() {
  return (
    <div className="boot">
      <p className="wordmark">Fireside</p>
    </div>
  );
}

function RequireProfile() {
  const { me } = useApp();
  if (!me) return <Navigate to="/login" replace />;
  if (!me.finishedIntro) return <Navigate to="/join" replace />;
  return <Outlet />;
}

export function App() {
  const { ready, suspended, me } = useApp();
  if (!ready) return <Boot />;
  if (me && suspended) return <Suspended />;

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/join" element={<Onboarding />} />
      <Route element={<RequireProfile />}>
        <Route element={<Shell />}>
          <Route path="/discover" element={<Discover />} />
          <Route path="/discover/more" element={<More />} />
          <Route path="/passed" element={<Passed />} />
          <Route path="/events" element={<Events />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/chats/:id" element={<Chat />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/membership" element={<Membership />} />
          <Route path="/safety" element={<Safety />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/moderation" element={<Moderation />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
