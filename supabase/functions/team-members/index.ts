// Supabase Edge Function: team-members (2026-12-28)
// Quản lý thành viên gói Team cho trang /account và trang nhận lời mời /team-invite.
//
// Body: { action, ... }
//   list                          người mua: các gói Team của mình (suất, người dùng, số máy, lời mời đang chờ)
//   invite  { license_id, email } người mua: mời vào suất. Suất đang có người -> người cũ mất quyền ngay ("Đổi người")
//   cancel  { license_id }        người mua: huỷ lời mời đang chờ
//   remove  { license_id }        người mua: gỡ người khỏi suất, để trống
//   preview { token }             KHÔNG cần đăng nhập: thông tin lời mời để hiện trang /team-invite
//   accept  { token }             người được mời (đã đăng nhập ĐÚNG email được mời): nhận suất
//
// VÌ SAO phải bấm link trong email chứ không tự gán theo email: `sign-up` tạo tài khoản với email_confirm = true mà không
// xác minh hộp thư, nên ai cũng đăng ký được bằng email người khác. Mã trong link chứng minh đúng chủ hộp thư.
//
// Secrets dùng chung sẵn có: RESEND_API_KEY, SITE_URL. Bảng/hàm: sql/schema_team_seats.sql.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE_URL = (Deno.env.get("SITE_URL") || "https://www.onetools-bim.com").replace(/\/+$/, "");
const INVITE_DAYS = 14;
const MAX_INVITES_PER_DAY = 20; // mỗi nhóm - chặn lạm dụng để gửi email hàng loạt

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}
const fail = (code: string, message: string, status = 400) => json({ status: "error", code, message }, status);

const normEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
const isLive = (l: any) => l?.status === "active" && new Date(l.expires_at) > new Date();

async function sendInviteEmail(to: string, buyerEmail: string, token: string): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return false;
  const link = `${SITE_URL}/team-invite?token=${token}`;
  const b = esc(buyerEmail), t = esc(to);
  const btn = (text: string) =>
    `<p><a href="${link}" style="display:inline-block;padding:12px 22px;background:#C2A47C;color:#292929;` +
    `text-decoration:none;font-weight:bold;">${text}</a></p>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "OneTools <support@onetools-bim.com>",
        to: [to],
        subject: "You're invited to a OneTools Team plan / Lời mời dùng OneTools gói Team",
        html:
          `<p><b>${b}</b> has invited you to use <b>OneTools</b> for Autodesk Revit on their Team plan.</p>` +
          `<p>Click the button below, create a OneTools account with this email address (<b>${t}</b>) and choose your own password. If you already have an account, just log in. ` +
          `You can use it on up to 2 computers and won't need a License Key.</p>` +
          btn("Accept invitation") +
          `<p>This link is valid for ${INVITE_DAYS} days. If you weren't expecting it, you can ignore this email.</p>` +
          `<hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />` +
          `<p><b>${b}</b> đã mời bạn dùng <b>OneTools</b> cho Autodesk Revit trong gói Team của họ.</p>` +
          `<p>Bấm nút bên dưới, tạo tài khoản OneTools bằng đúng email này (<b>${t}</b>) và tự đặt mật khẩu. Nếu đã có tài khoản thì chỉ cần đăng nhập. ` +
          `Bạn dùng được trên tối đa 2 máy và không cần nhập License Key.</p>` +
          btn("Nhận lời mời") +
          `<p>Link có hiệu lực trong ${INVITE_DAYS} ngày. Nếu bạn không biết về lời mời này, hãy bỏ qua email.</p>`,
      }),
    });
    if (!res.ok) console.error("[team-members] Resend lỗi:", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[team-members] Không gọi được Resend:", String(e));
    return false;
  }
}

async function revokePending(licenseId: string, exceptId?: string) {
  let q = supabase
    .from("team_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("license_id", licenseId)
    .is("accepted_at", null)
    .is("revoked_at", null);
  if (exceptId) q = q.neq("id", exceptId);
  const { error } = await q;
  if (error) throw error;
}

async function listTeams(userId: string) {
  const { data: teams, error } = await supabase
    .from("teams").select("id, created_at").eq("buyer_user_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  if (!teams?.length) return [];
  const teamIds = teams.map((t) => t.id);

  const { data: slots, error: slotErr } = await supabase
    .from("licenses")
    .select("id, team_id, team_slot, owner_user_id, email, max_seats, status, expires_at")
    .in("team_id", teamIds)
    .order("team_slot");
  if (slotErr) throw slotErr;
  const slotIds = (slots ?? []).map((s) => s.id);

  const { data: seats, error: seatErr } = await supabase
    .from("license_seats").select("license_id, last_seen_at").in("license_id", slotIds);
  if (seatErr) throw seatErr;
  const { data: invites, error: invErr } = await supabase
    .from("team_invites")
    .select("license_id, email, created_at, expires_at")
    .in("team_id", teamIds)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString());
  if (invErr) throw invErr;

  return teams.map((t) => {
    const mine = (slots ?? []).filter((s) => s.team_id === t.id);
    return {
      id: t.id,
      expires_at: mine[0]?.expires_at ?? null,
      active: mine.some(isLive),
      slots: mine.map((s) => {
        const used = (seats ?? []).filter((x) => x.license_id === s.id);
        const inv = (invites ?? []).find((x) => x.license_id === s.id);
        return {
          license_id: s.id,
          slot: s.team_slot,
          email: s.owner_user_id ? s.email : null,
          assigned: !!s.owner_user_id,
          is_me: s.owner_user_id === userId,
          devices: used.length,
          max_devices: s.max_seats,
          last_seen_at: used.map((x) => x.last_seen_at).filter(Boolean).sort().at(-1) ?? null,
          invite: inv ? { email: inv.email, expires_at: inv.expires_at } : null,
        };
      }),
    };
  });
}

// Trả về suất nếu người gọi đúng là người mua của nhóm; null nếu không.
async function ownedSlot(licenseId: unknown, userId: string) {
  if (!isUuid(licenseId)) return null;
  const { data: slot } = await supabase.from("licenses").select("*").eq("id", licenseId).maybeSingle();
  if (!slot?.team_id) return null;
  const { data: team } = await supabase
    .from("teams").select("id").eq("id", slot.team_id).eq("buyer_user_id", userId).maybeSingle();
  return team ? slot : null;
}

async function findInvite(token: unknown) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const { data: inv } = await supabase
    .from("team_invites").select("*").eq("token_hash", await sha256(token)).maybeSingle();
  if (!inv) return null;
  const { data: slot } = await supabase.from("licenses").select("*").eq("id", inv.license_id).maybeSingle();
  const { data: team } = await supabase.from("teams").select("buyer_user_id").eq("id", inv.team_id).maybeSingle();
  return { inv, slot, buyerId: team?.buyer_user_id ?? null };
}

const inviteUsable = (f: any) =>
  !!f && !f.inv.accepted_at && !f.inv.revoked_at && new Date(f.inv.expires_at) > new Date() &&
  isLive(f.slot) && !f.slot.owner_user_id;

const INVITE_INVALID = () =>
  fail("INVITE_INVALID", "Lời mời không còn hiệu lực. Hãy nhờ người mua gói Team gửi lại.", 410);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    // ----- Không cần đăng nhập -----
    if (action === "preview") {
      const f = await findInvite(body.token);
      if (f?.inv.accepted_at) return json({ status: "ok", state: "accepted", email: f.inv.email });
      if (!inviteUsable(f)) return INVITE_INVALID();
      const { data: buyer } = f!.buyerId
        ? await supabase.auth.admin.getUserById(f!.buyerId)
        : { data: null };
      return json({
        status: "ok", state: "pending", email: f!.inv.email,
        buyer_email: buyer?.user?.email ?? null, expires_at: f!.slot.expires_at,
      });
    }

    // ----- Cần đăng nhập -----
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user) {
      return fail("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.", 401);
    }
    const myEmail = normEmail(user.email);

    if (action === "list") return json({ status: "ok", teams: await listTeams(user.id) });

    if (action === "accept") {
      const f = await findInvite(body.token);
      if (!inviteUsable(f)) return INVITE_INVALID();
      if (f!.inv.email !== myEmail) {
        return fail("WRONG_EMAIL", `Lời mời này dành cho ${f!.inv.email}. Hãy đăng nhập đúng tài khoản đó.`, 403);
      }
      // Điều kiện owner_user_id is null nằm ngay trong câu update: 2 yêu cầu cùng lúc chỉ 1 cái thành công.
      const { data: got, error } = await supabase
        .from("licenses")
        .update({ owner_user_id: user.id, email: myEmail })
        .eq("id", f!.slot.id)
        .is("owner_user_id", null)
        .select("id");
      if (error?.code === "23505") {
        return fail("ALREADY_MEMBER", "Tài khoản này đã có một suất trong nhóm.", 409);
      }
      if (error) throw error;
      if (!got?.length) return INVITE_INVALID();
      await supabase.from("team_invites").update({ accepted_at: new Date().toISOString() }).eq("id", f!.inv.id);
      return json({ status: "ok" });
    }

    if (!["invite", "cancel", "remove"].includes(action)) return fail("BAD_ACTION", "Yêu cầu không hợp lệ.");

    // ----- Chỉ người mua -----
    const slot = await ownedSlot(body.license_id, user.id);
    if (!slot) return fail("NOT_BUYER", "Không tìm thấy suất này trong gói Team của bạn.", 403);

    if (action === "cancel") {
      await revokePending(slot.id);
      return json({ status: "ok", teams: await listTeams(user.id) });
    }

    if (action === "remove") {
      await revokePending(slot.id);
      const { error } = await supabase.rpc("team_release_slot", { p_license_id: slot.id });
      if (error) throw error;
      return json({ status: "ok", teams: await listTeams(user.id) });
    }

    // ----- invite -----
    const email = normEmail(body.email);
    if (email.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) {
      return fail("BAD_EMAIL", "Email không hợp lệ.");
    }
    if (!isLive(slot)) return fail("TEAM_EXPIRED", "Gói Team đã hết hạn.");

    const { data: teamSlots, error: tsErr } = await supabase
      .from("licenses").select("id, owner_user_id, email").eq("team_id", slot.team_id);
    if (tsErr) throw tsErr;
    const taken = (teamSlots ?? []).some((s) =>
      s.owner_user_id && (normEmail(s.email) === email || (email === myEmail && s.owner_user_id === user.id)));
    if (taken) return fail("ALREADY_MEMBER", "Người này đã có một suất trong nhóm.", 409);

    // Người mua tự nhận suất: đã đăng nhập đúng tài khoản nên không cần gửi email.
    if (email === myEmail) {
      await revokePending(slot.id);
      if (slot.owner_user_id) {
        const { error } = await supabase.rpc("team_release_slot", { p_license_id: slot.id });
        if (error) throw error;
      }
      const { error } = await supabase
        .from("licenses").update({ owner_user_id: user.id, email: myEmail })
        .eq("id", slot.id).is("owner_user_id", null);
      if (error) throw error;
      return json({ status: "ok", assigned: true, teams: await listTeams(user.id) });
    }

    const nowIso = new Date().toISOString();
    const { data: dup } = await supabase
      .from("team_invites").select("id").eq("team_id", slot.team_id).eq("email", email).neq("license_id", slot.id)
      .is("accepted_at", null).is("revoked_at", null).gt("expires_at", nowIso).limit(1);
    if (dup?.length) return fail("ALREADY_INVITED", "Email này đang có lời mời ở suất khác.", 409);

    const { count } = await supabase
      .from("team_invites").select("id", { count: "exact", head: true })
      .eq("team_id", slot.team_id).gt("created_at", new Date(Date.now() - 86400000).toISOString());
    if ((count ?? 0) >= MAX_INVITES_PER_DAY) {
      return fail("TOO_MANY_INVITES", "Bạn đã gửi quá nhiều lời mời hôm nay. Vui lòng thử lại vào ngày mai.", 429);
    }

    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const { data: inv, error: insErr } = await supabase
      .from("team_invites")
      .insert({
        team_id: slot.team_id,
        license_id: slot.id,
        email,
        token_hash: await sha256(token),
        expires_at: new Date(Date.now() + INVITE_DAYS * 86400000).toISOString(),
      })
      .select("id")
      .single();
    if (insErr) throw insErr;

    // Gửi email TRƯỚC khi gỡ người cũ / huỷ lời mời cũ: gửi lỗi thì mọi thứ giữ nguyên.
    if (!(await sendInviteEmail(email, user.email ?? "", token))) {
      await supabase.from("team_invites").update({ revoked_at: nowIso }).eq("id", inv.id);
      return fail("EMAIL_FAILED", "Không gửi được email mời. Vui lòng thử lại sau.", 502);
    }
    await revokePending(slot.id, inv.id);
    if (slot.owner_user_id) {
      const { error } = await supabase.rpc("team_release_slot", { p_license_id: slot.id });
      if (error) throw error;
    }
    return json({ status: "ok", teams: await listTeams(user.id) });
  } catch (e) {
    console.error("[team-members]", e);
    return fail("INTERNAL_ERROR", "Lỗi máy chủ. Vui lòng thử lại.", 500);
  }
});
