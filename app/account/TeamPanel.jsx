"use client";

// Khối "Thành viên gói Team" trên trang /account - chỉ hiện với tài khoản đã MUA gói Team.
// Mọi thao tác đi qua Edge Function team-members (trình duyệt không đọc/ghi thẳng bảng teams).

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { callEdgeFunction } from "../../lib/callEdgeFunction";

const STR = {
  vi: {
    title: "Thành viên gói Team",
    intro: "Mỗi người dùng một tài khoản riêng, trên tối đa 2 máy. Nhập email đồng nghiệp để gửi lời mời; họ không cần License Key.",
    until: (d) => `Hạn dùng: ${d}`,
    expired: "Gói Team này đã hết hạn.",
    renew: "Mua lại gói Team bằng tài khoản này để gia hạn: thành viên và máy đã kích hoạt giữ nguyên, thời hạn được cộng tiếp.",
    renewBtn: "Gia hạn",
    slot: (n) => `Suất ${n}`,
    me: "(bạn)",
    empty: "Chưa có người dùng",
    devices: (a, b) => `Đang dùng ${a}/${b} máy`,
    lastSeen: (d) => `gần nhất ${d}`,
    waiting: (e) => `Đã mời ${e}, đang chờ nhận`,
    placeholder: "Email đồng nghiệp",
    invite: "Gửi lời mời",
    change: "Đổi người",
    remove: "Gỡ",
    resend: "Gửi lại",
    cancelInvite: "Huỷ lời mời",
    close: "Đóng",
    takeSeat: "Dùng cho tôi",
    confirmChange: (e) => `${e} sẽ mất quyền dùng OneTools trên mọi máy ngay sau khi lời mời mới được gửi. Tiếp tục?`,
    confirmRemove: (e) => `Gỡ ${e} khỏi gói Team? Người này sẽ mất quyền dùng trên mọi máy.`,
    sent: (e) => `Đã gửi lời mời tới ${e}.`,
    done: "Đã cập nhật.",
    loadError: "Không tải được danh sách thành viên gói Team.",
    retry: "Thử lại",
  },
  en: {
    title: "Team members",
    intro: "Each person uses their own account on up to 2 computers. Enter a colleague's email to invite them; they don't need a License Key.",
    until: (d) => `Expires: ${d}`,
    expired: "This Team plan has expired.",
    renew: "Buy the Team plan again with this account to renew: members and activated computers stay as they are, and the time is added on.",
    renewBtn: "Renew",
    slot: (n) => `Seat ${n}`,
    me: "(you)",
    empty: "Not assigned",
    devices: (a, b) => `Using ${a}/${b} computers`,
    lastSeen: (d) => `last seen ${d}`,
    waiting: (e) => `Invited ${e}, waiting for them to accept`,
    placeholder: "Colleague's email",
    invite: "Send invite",
    change: "Change person",
    remove: "Remove",
    resend: "Resend",
    cancelInvite: "Cancel invite",
    close: "Close",
    takeSeat: "Use it myself",
    confirmChange: (e) => `${e} will lose access to OneTools on all computers as soon as the new invite is sent. Continue?`,
    confirmRemove: (e) => `Remove ${e} from the Team plan? They will lose access on all computers.`,
    sent: (e) => `Invite sent to ${e}.`,
    done: "Updated.",
    loadError: "Couldn't load your Team members.",
    retry: "Try again",
  },
};

const ERR_EN = {
  UNAUTHENTICATED: "Your session has expired. Please log in again.",
  NOT_BUYER: "This seat isn't part of your Team plan.",
  BAD_EMAIL: "That email address isn't valid.",
  TEAM_EXPIRED: "This Team plan has expired.",
  ALREADY_MEMBER: "This person already has a seat in the team.",
  ALREADY_INVITED: "This email already has a pending invite for another seat.",
  TOO_MANY_INVITES: "You've sent too many invites today. Please try again tomorrow.",
  EMAIL_FAILED: "The invite email couldn't be sent. Please try again later.",
  INTERNAL_ERROR: "Server error. Please try again.",
};

async function callTeam(body) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { ok: false, data: { code: "UNAUTHENTICATED", message: "Phiên đăng nhập đã hết hạn." } };
  return callEdgeFunction("team-members", body, token);
}

export default function TeamPanel({ lang, userEmail, hasTeamSeat, onChanged }) {
  const s = STR[lang];
  const [teams, setTeams] = useState([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState(null); // license_id của suất đang mở ô "Đổi người"
  const [emails, setEmails] = useState({});
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null); // { id, ok, text }

  const load = useCallback(async () => {
    const { ok, data } = await callTeam({ action: "list" });
    setLoadFailed(!ok);
    if (ok) setTeams(data.teams || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const fmt = (v) => (v ? new Date(v).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US") : "—");

  const run = async (slot, body, okText) => {
    setBusy(slot.license_id);
    setMsg(null);
    const { ok, data } = await callTeam({ license_id: slot.license_id, ...body });
    setBusy(null);
    if (!ok || data.status !== "ok") {
      const text = (lang === "en" && ERR_EN[data?.code]) || data?.message || ERR_EN.INTERNAL_ERROR;
      setMsg({ id: slot.license_id, ok: false, text });
      return;
    }
    setTeams(data.teams || []);
    setEditing(null);
    setEmails((cur) => ({ ...cur, [slot.license_id]: "" }));
    setMsg({ id: slot.license_id, ok: true, text: okText });
    // Suất của chính người mua thay đổi -> phần "License hiện tại" phía trên cũng phải tải lại.
    if (slot.is_me || data.assigned) onChanged?.();
  };

  const submit = (e, slot) => {
    e.preventDefault();
    const email = (emails[slot.license_id] || "").trim();
    if (!email) return;
    if (slot.assigned && !window.confirm(s.confirmChange(slot.email))) return;
    const self = email.toLowerCase() === (userEmail || "").toLowerCase();
    run(slot, { action: "invite", email }, self ? s.done : s.sent(email));
  };

  if (loadFailed) {
    if (!hasTeamSeat) return null; // tài khoản Pro / Trial: không báo lỗi về gói Team mà họ không có
    return (
      <div className="acc-card">
        <p className="acc-card-title">{s.title}</p>
        <p className="acc-msg error" style={{ marginTop: 0 }}>{s.loadError}</p>
        <button className="tm-link" onClick={load}>{s.retry}</button>
        <style>{CSS}</style>
      </div>
    );
  }
  if (teams.length === 0) return null;

  return (
    <>
      <style>{CSS}</style>
      {teams.map((team) => {
        const iAmMember = team.slots.some((x) => x.is_me);
        return (
          <div className="acc-card" key={team.id}>
            <p className="acc-card-title">{s.title}</p>
            <p className="acc-empty" style={{ marginTop: 0 }}>
              {team.active ? s.intro : s.expired} {s.until(fmt(team.expires_at))}
            </p>
            {new Date(team.expires_at) - Date.now() < 60 * 86400000 && (
              <p className="acc-msg">{s.renew} <a className="tm-link" href="/#pricing">{s.renewBtn}</a></p>
            )}
            {team.slots.map((slot) => {
              const id = slot.license_id;
              const isBusy = busy === id;
              const showForm = team.active && (editing === id || (!slot.assigned && !slot.invite));
              return (
                <div className="tm-slot" key={id}>
                  <div className="tm-head">
                    <div className="tm-who">
                      <span className="tm-num">{s.slot(slot.slot)}</span>
                      <span className={slot.assigned ? "tm-email" : "tm-dim"}>
                        {slot.assigned
                          ? `${slot.email || "—"} ${slot.is_me ? s.me : ""}`
                          : slot.invite ? s.waiting(slot.invite.email) : s.empty}
                      </span>
                      {slot.assigned && (
                        <span className="tm-dim tm-small">
                          {s.devices(slot.devices, slot.max_devices)}
                          {slot.last_seen_at ? ` · ${s.lastSeen(fmt(slot.last_seen_at))}` : ""}
                        </span>
                      )}
                    </div>
                    {team.active && (
                      <div className="tm-actions">
                        {slot.assigned && (
                          <button className="tm-link" disabled={isBusy} onClick={() => setEditing(editing === id ? null : id)}>
                            {editing === id ? s.close : s.change}
                          </button>
                        )}
                        {slot.assigned && !slot.is_me && (
                          <button
                            className="tm-link"
                            disabled={isBusy}
                            onClick={() => window.confirm(s.confirmRemove(slot.email)) && run(slot, { action: "remove" }, s.done)}
                          >
                            {s.remove}
                          </button>
                        )}
                        {!slot.assigned && slot.invite && (
                          <>
                            <button
                              className="tm-link"
                              disabled={isBusy}
                              onClick={() => run(slot, { action: "invite", email: slot.invite.email }, s.sent(slot.invite.email))}
                            >
                              {s.resend}
                            </button>
                            <button className="tm-link" disabled={isBusy} onClick={() => run(slot, { action: "cancel" }, s.done)}>
                              {s.cancelInvite}
                            </button>
                          </>
                        )}
                        {!slot.assigned && !slot.invite && !iAmMember && (
                          <button
                            className="tm-link"
                            disabled={isBusy}
                            onClick={() => run(slot, { action: "invite", email: userEmail }, s.done)}
                          >
                            {s.takeSeat}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {showForm && (
                    <form className="acc-form tm-form" onSubmit={(e) => submit(e, slot)}>
                      <input
                        className="acc-input"
                        type="email"
                        required
                        aria-label={`${s.placeholder} (${s.slot(slot.slot)})`}
                        placeholder={s.placeholder}
                        value={emails[id] || ""}
                        onChange={(e) => setEmails((cur) => ({ ...cur, [id]: e.target.value }))}
                      />
                      <button className="acc-btn" type="submit" disabled={isBusy}>{isBusy ? "..." : s.invite}</button>
                    </form>
                  )}
                  {msg?.id === id && (
                    <p className={`acc-msg ${msg.ok ? "success" : "error"}`} role="status">{msg.text}</p>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

const CSS = `
  .tm-slot { padding: 14px 0; border-top: 1px solid var(--line); }
  .tm-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
  .tm-who { display: flex; flex-direction: column; gap: 3px; min-width: 0; font-size: 14.5px; }
  .tm-num { color: var(--text-dim); font-size: 12px; }
  .tm-email { word-break: break-all; }
  .tm-dim { color: var(--text-dim); word-break: break-word; }
  .tm-small { font-size: 12.5px; }
  .tm-actions { display: flex; gap: 16px; flex-wrap: wrap; }
  .tm-link { background: none; border: none; padding: 4px 0; color: var(--accent); font-size: 13.5px; cursor: pointer; font-family: inherit; }
  .tm-link:hover { text-decoration: underline; }
  .tm-link:disabled { opacity: 0.5; cursor: not-allowed; }
  .tm-form { margin-top: 12px; }
`;
