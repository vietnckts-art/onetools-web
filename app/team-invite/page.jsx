"use client";

// Trang nhận lời mời gói Team - đích của link trong email do Edge Function team-members gửi.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabaseClient";
import { callEdgeFunction } from "../../lib/callEdgeFunction";
import { useLang } from "../../lib/useLang";

const STR = {
  vi: {
    title: "Lời mời gói Team",
    loading: "Đang tải...",
    from: (b) => `${b || "Đồng nghiệp của bạn"} đã mời bạn dùng OneTools trong gói Team của họ.`,
    terms: "Bạn dùng được trên tối đa 2 máy, không cần nhập License Key.",
    needLogin: (e) => `Chưa có tài khoản OneTools? Tạo tài khoản bằng email ${e} và tự đặt mật khẩu. Đã có thì đăng nhập.`,
    login: "Đăng nhập",
    signup: "Tạo tài khoản",
    accept: "Nhận lời mời",
    accepting: "Đang xử lý...",
    wrong: (me, e) => `Bạn đang đăng nhập bằng ${me}. Lời mời này dành cho ${e}.`,
    switchBtn: "Đăng xuất để đổi tài khoản",
    invalid: "Lời mời không còn hiệu lực. Hãy nhờ người mua gói Team gửi lại.",
    already: "Tài khoản này đã có một suất trong nhóm.",
    accepted: "Lời mời này đã được nhận.",
    done: "Bạn đã có bản quyền OneTools",
    doneSub: "Mở Revit, vào ONE Tools và đăng nhập bằng tài khoản này. Nếu Revit đang mở, hãy khởi động lại.",
    account: "Xem tài khoản",
    download: "Tải OneTools",
    error: "Có lỗi xảy ra. Vui lòng thử lại.",
    retry: "Thử lại",
  },
  en: {
    title: "Team invitation",
    loading: "Loading...",
    from: (b) => `${b || "Your colleague"} has invited you to use OneTools on their Team plan.`,
    terms: "You can use it on up to 2 computers, no License Key needed.",
    needLogin: (e) => `New to OneTools? Create an account with ${e} and choose your own password. Already have one? Log in.`,
    login: "Log in",
    signup: "Create account",
    accept: "Accept invitation",
    accepting: "Processing...",
    wrong: (me, e) => `You're logged in as ${me}. This invitation is for ${e}.`,
    switchBtn: "Log out to switch accounts",
    invalid: "This invitation is no longer valid. Ask the Team plan's buyer to send a new one.",
    already: "This account already has a seat in the team.",
    accepted: "This invitation has already been accepted.",
    done: "You now have a OneTools license",
    doneSub: "Open Revit, go to ONE Tools and sign in with this account. If Revit is already open, restart it.",
    account: "View account",
    download: "Download OneTools",
    error: "Something went wrong. Please try again.",
    retry: "Try again",
  },
};

export default function TeamInvitePage() {
  const { lang, setLang, mounted } = useLang();
  const [token, setToken] = useState("");
  const [view, setView] = useState("loading"); // loading | pending | invalid | accepted | done | error
  const [invite, setInvite] = useState(null);
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errKey, setErrKey] = useState(null);

  const load = useCallback(async () => {
    setView("loading");
    const tk = new URLSearchParams(window.location.search).get("token") || "";
    setToken(tk);
    const { data: ses } = await supabase.auth.getSession();
    setSession(ses?.session || null);
    const { ok, data } = await callEdgeFunction("team-members", { action: "preview", token: tk });
    if (ok && data.state === "accepted") return setView("accepted");
    if (ok) {
      try { sessionStorage.setItem("onetools-invite-email", data.email); } catch {}
      setInvite(data);
      return setView("pending");
    }
    setView(data?.code === "INVITE_INVALID" ? "invalid" : "error");
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!mounted) return null;
  const s = STR[lang];
  const back = encodeURIComponent(`/team-invite?token=${token}`);
  const myEmail = session?.user?.email || "";
  const emailOk = invite && myEmail.toLowerCase() === invite.email;

  const accept = async () => {
    setBusy(true);
    setErrKey(null);
    const { data: ses } = await supabase.auth.getSession();
    const at = ses?.session?.access_token;
    if (!at) { setSession(null); setBusy(false); return; }
    const { ok, data } = await callEdgeFunction("team-members", { action: "accept", token }, at);
    setBusy(false);
    if (ok) return setView("done");
    if (data?.code === "INVITE_INVALID") return setView("invalid");
    setErrKey(data?.code === "ALREADY_MEMBER" ? "already" : "error");
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  return (
    <div className="ti-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=Inter:wght@400;500;600&display=swap');
        .ti-root {
          --bg: #292929; --bg-raised: #323232; --line: #454545;
          --text: #FFFFFF; --text-dim: #B5AA9A; --accent: #C2A47C; --error: #E89A9A;
          min-height: 100vh; background: var(--bg); color: var(--text);
          font-family: 'Inter', -apple-system, sans-serif;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .ti-root * { box-sizing: border-box; }
        .ti-card { width: 100%; max-width: 460px; border: 1px solid var(--line); background: var(--bg-raised); padding: 36px 32px; }
        .ti-lang { display: flex; justify-content: flex-end; gap: 12px; margin-bottom: 14px; }
        .ti-lang button { background: none; border: none; padding: 4px; color: var(--text-dim); cursor: pointer; font-size: 13px; }
        .ti-lang button.active { color: var(--accent); font-weight: 600; }
        .ti-title { font-family: 'Oswald', sans-serif; text-transform: uppercase; font-size: 24px; font-weight: 700; margin: 0 0 14px; color: var(--accent); }
        .ti-p { font-size: 15px; line-height: 1.6; margin: 0 0 12px; overflow-wrap: anywhere; }
        .ti-p.dim { color: var(--text-dim); font-size: 14px; }
        .ti-p.err { color: var(--error); font-size: 14px; }
        .ti-actions { display: flex; flex-direction: column; gap: 10px; margin-top: 22px; }
        .ti-btn {
          display: block; width: 100%; text-align: center; padding: 13px; font-size: 14px; font-weight: 600;
          text-decoration: none; border: 1px solid var(--line); color: var(--text); background: none; cursor: pointer; font-family: inherit;
        }
        .ti-btn:hover { border-color: var(--accent); }
        .ti-btn.primary { background: var(--accent); color: #292929; border-color: var(--accent); }
        .ti-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      `}</style>
      <div className="ti-card">
        <div className="ti-lang">
          <button className={lang === "vi" ? "active" : ""} onClick={() => setLang("vi")}>VI</button>
          <button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>EN</button>
        </div>
        <h1 className="ti-title">{view === "done" ? s.done : s.title}</h1>

        {view === "loading" && <p className="ti-p dim">{s.loading}</p>}

        {(view === "invalid" || view === "accepted") && (
          <>
            <p className="ti-p">{view === "invalid" ? s.invalid : s.accepted}</p>
            <div className="ti-actions"><Link href="/account" className="ti-btn">{s.account}</Link></div>
          </>
        )}

        {view === "error" && (
          <>
            <p className="ti-p">{s.error}</p>
            <div className="ti-actions"><button className="ti-btn" onClick={load}>{s.retry}</button></div>
          </>
        )}

        {view === "done" && (
          <>
            <p className="ti-p">{s.doneSub}</p>
            <div className="ti-actions">
              <Link href="/" className="ti-btn primary">{s.download}</Link>
              <Link href="/account" className="ti-btn">{s.account}</Link>
            </div>
          </>
        )}

        {view === "pending" && (
          <>
            <p className="ti-p">{s.from(invite.buyer_email)}</p>
            <p className="ti-p dim">{s.terms}</p>
            {!session && (
              <>
                <p className="ti-p">{s.needLogin(invite.email)}</p>
                <div className="ti-actions">
                  <Link href={`/signup?redirect=${back}`} className="ti-btn primary">{s.signup}</Link>
                  <Link href={`/login?redirect=${back}`} className="ti-btn">{s.login}</Link>
                </div>
              </>
            )}
            {session && !emailOk && (
              <>
                <p className="ti-p err">{s.wrong(myEmail, invite.email)}</p>
                <div className="ti-actions"><button className="ti-btn" onClick={logout}>{s.switchBtn}</button></div>
              </>
            )}
            {session && emailOk && (
              <div className="ti-actions">
                <button className="ti-btn primary" disabled={busy} onClick={accept}>{busy ? s.accepting : s.accept}</button>
              </div>
            )}
            {errKey && <p className="ti-p err" role="alert" style={{ marginTop: 14 }}>{s[errKey]}</p>}
          </>
        )}
      </div>
    </div>
  );
}
