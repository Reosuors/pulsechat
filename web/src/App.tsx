import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Home from "./pages/Home";
import Chats from "./pages/Chats";
import Stories from "./pages/Stories";
import Groups from "./pages/Groups";
import Bots from "./pages/Bots";
import Engine from "./pages/Engine";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Commands from "./pages/Commands";
import ChatRoom from "./pages/ChatRoom";

export default function App() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <div className="auth-shell">
        <div className="muted">جارٍ التحميل…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/chats" element={<Chats />} />
        <Route path="/chats/:chatId" element={<ChatRoom />} />
        <Route path="/stories" element={<Stories />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/bots" element={<Bots />} />
        <Route path="/engine" element={<Engine />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/commands" element={<Commands />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
