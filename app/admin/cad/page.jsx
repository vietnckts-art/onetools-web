"use client";

// Trang quản trị OneTools CAD. Dữ liệu ở dự án Supabase riêng (lib/supabaseCad.js), tách khỏi /admin của bản Revit.
// Đăng nhập bằng email và mật khẩu của tài khoản OneTools CAD có quyền admin (profiles.is_admin).
import { useEffect, useState } from "react";
import { supabaseCad } from "../../../lib/supabaseCad";
import Accounts from "./_parts/Accounts";
import Announcements from "./_parts/Announcements";
import Feedback from "./_parts/Feedback";
import Releases from "./_parts/Releases";
import Sources from "./_parts/Sources";
import { adminStyles } from "./_parts/shared";

const supabase = supabaseCad();
const TABS = [
  ["releases", "Bản cập nhật", Releases],
  ["accounts", "Tài khoản", Accounts],
  ["sources", "Nguồn khách", Sources],
  ["announcements", "Thông báo add-in", Announcements],
  ["feedback", "Phản hồi", Feedback],
];

function Login({ onDone }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMessage(error.code === "invalid_credentials" ? "Email hoặc mật khẩu không đúng." : "Lỗi: " + error.message);
    else onDone();
  };
  return (
    <form className="admin-form login" onSubmit={submit}>
      <h3 style={{ marginTop: 0 }}>Quản trị OneTools CAD</h3>
      <p className="acq-small">Dùng tài khoản OneTools CAD có quyền admin. Đây không phải tài khoản của bản Revit.</p>
      <div className="form-row"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="form-row"><label htmlFor="password">Mật khẩu</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <button className="btn-primary" style={{ margin: 0 }} disabled={busy}>{busy ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      {message && <p className="acq-error">{message}</p>}
    </form>
  );
}

export default function CadAdminPage() {
  const [state, setState] = useState("checking"); // checking | login | denied | error | ready
  const [tab, setTab] = useState("releases");

  const check = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setState("login");
    const { data: admin, error } = await supabase.rpc("is_admin");
    setState(error ? "error" : admin === true ? "ready" : "denied");
  };
  useEffect(() => { check(); }, []);

  const signOut = async () => {
    await supabase.auth.signOut({ scope: "local" }); // không đăng xuất add-in trên máy đang dùng cùng tài khoản
    setState("login");
  };
  const Current = TABS.find(([k]) => k === tab)[2];

  return (
    <div className="admin-root">
      <style dangerouslySetInnerHTML={{ __html: adminStyles }} />
      {state === "checking" && <p style={{ padding: 32 }}>Đang kiểm tra quyền truy cập...</p>}
      {state === "login" && <Login onDone={check} />}
      {(state === "denied" || state === "error") && (
        <div className="admin-form login">
          <p style={{ marginTop: 0 }}>{state === "denied" ? "Tài khoản này không có quyền admin của OneTools CAD." : "Chưa kiểm tra được quyền. Vui lòng thử lại."}</p>
          <button className="btn-ghost" onClick={signOut}>Đăng nhập tài khoản khác</button>
        </div>
      )}
      {state === "ready" && (
        <>
          <header className="admin-header"><h1>OneTools CAD Admin</h1><button className="btn-ghost" onClick={signOut}>Đăng xuất</button></header>
          <nav className="admin-tabs">{TABS.map(([k, label]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>)}</nav>
          <main className="admin-main"><Current /></main>
        </>
      )}
    </div>
  );
}
