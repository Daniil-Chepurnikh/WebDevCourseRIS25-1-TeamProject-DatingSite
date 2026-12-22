import { Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Landing } from "./pages/Landing";
import { Auth } from "./pages/Auth";
import { Dating } from "./pages/Dating";
import { Likes } from "./pages/Likes";
import { Messages } from "./pages/Messages";
import { Profile } from "./pages/Profile";
import { Settings } from "./pages/Settings";
import { Campfire } from "./pages/Campfire";
import { BlindDate } from "./pages/BlindDate";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/app" element={<Layout />}>
        <Route index element={<Dating />} />
        <Route path="likes" element={<Likes />} />
        <Route path="messages" element={<Messages />} />
        <Route path="profile" element={<Profile />} />
        <Route path="campfire" element={<Campfire />} />
        <Route path="blind-date" element={<BlindDate />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
