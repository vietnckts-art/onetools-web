// =====================================================================
// get-announcements — thông báo từ server tới add-in OneTools (2026-12-10)
//
// POST (add-in gọi kèm anon key, verify_jwt mặc định):
//   1) Lấy danh sách:  { audience, channel, version, lang? }
//      -> { status: "ok", items: [ {id, kind, title_vi, title_en, body_vi, body_en, link_url, button_vi, button_en,
//                                    show_toast, priority, starts_at, ends_at} ] }
//   2) Ghi sự kiện:    { action: "event", id, event: "shown"|"clicked"|"dismissed", hwid, version, channel, audience }
//      -> { status: "ok" }   (mỗi máy chỉ ghi 1 lần cho mỗi cặp thông báo + sự kiện)
//
// audience: "guest" (chưa đăng nhập) | "trial" | "free" (hết hạn) | "pro" (trả phí)
// channel : "web" | "store"
// Lọc: is_active, starts_at <= now < ends_at (nếu có), audience chứa 'all' hoặc đúng nhóm, channel 'all' hoặc đúng
// kênh, min_version <= version <= max_version (nếu có).
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: object, statusCode = 200) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function cut(v: unknown, n: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, n) : null;
}

const AUDIENCES = ["guest", "trial", "free", "pro"];
const EVENTS = ["shown", "clicked", "dismissed"];

// "1.4.1.1" -> [1,4,1,1]; so sánh đủ 4 phần (1.4 == 1.4.0.0)
function parseVersion(v: string | null | undefined): number[] | null {
  if (!v) return null;
  const t = v.trim().replace(/^v/i, "").split(/[-+ ]/)[0];
  const parts = t.split(".").map((x) => parseInt(x, 10));
  if (parts.some((x) => isNaN(x))) return null;
  while (parts.length < 4) parts.push(0);
  return parts.slice(0, 4);
}

function cmpVersion(a: number[], b: number[]): number {
  for (let i = 0; i < 4; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ status: "error", message: "POST only" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ status: "error", message: "Bad JSON" }, 400);
  }

  const audience = AUDIENCES.includes(String(body.audience)) ? String(body.audience) : "guest";
  const channel = body.channel === "store" ? "store" : "web";
  const version = cut(body.version, 32);

  try {
    // ---------- 2) Ghi sự kiện ----------
    if (body.action === "event") {
      const id = cut(body.id, 64);
      const event = String(body.event);
      const hwid = cut(body.hwid, 128);
      if (!id || !EVENTS.includes(event) || !hwid) return json({ status: "error", message: "Missing fields" }, 400);

      // Thông báo phải tồn tại (chặn rác)
      const { data: ann } = await supabase.from("announcements").select("id").eq("id", id).maybeSingle();
      if (!ann) return json({ status: "ok" });

      // Mỗi máy 1 lần / cặp (thông báo, sự kiện)
      const { count } = await supabase
        .from("announcement_events")
        .select("id", { count: "exact", head: true })
        .eq("announcement_id", id)
        .eq("event", event)
        .eq("hwid", hwid);
      if ((count ?? 0) === 0) {
        await supabase.from("announcement_events").insert([
          { announcement_id: id, event, hwid, app_version: version, channel, audience },
        ]);
      }
      return json({ status: "ok" });
    }

    // ---------- 1) Lấy danh sách ----------
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("announcements")
      .select(
        "id, kind, title_vi, title_en, body_vi, body_en, link_url, button_vi, button_en, audience, channel, " +
          "min_version, max_version, starts_at, ends_at, show_toast, priority"
      )
      .eq("is_active", true)
      .lte("starts_at", nowIso)
      .or(`ends_at.is.null,ends_at.gt."${nowIso}"`)
      .in("channel", ["all", channel])
      .order("priority", { ascending: false })
      .order("starts_at", { ascending: false })
      .limit(50);

    if (error) return json({ status: "error", message: error.message }, 500);

    const v = parseVersion(version);
    const items = (data || [])
      .filter((a: Record<string, unknown>) => {
        const aud = (a.audience as string[]) || ["all"];
        if (!aud.includes("all") && !aud.includes(audience)) return false;
        if (v) {
          const minV = parseVersion(a.min_version as string);
          const maxV = parseVersion(a.max_version as string);
          if (minV && cmpVersion(v, minV) < 0) return false;
          if (maxV && cmpVersion(v, maxV) > 0) return false;
        }
        return true;
      })
      .slice(0, 20)
      .map((a: Record<string, unknown>) => ({
        id: a.id,
        kind: a.kind,
        title_vi: a.title_vi,
        title_en: a.title_en,
        body_vi: a.body_vi,
        body_en: a.body_en,
        link_url: a.link_url,
        button_vi: a.button_vi,
        button_en: a.button_en,
        show_toast: a.show_toast,
        priority: a.priority,
        starts_at: a.starts_at,
        ends_at: a.ends_at,
      }));

    return json({ status: "ok", items });
  } catch (e) {
    return json({ status: "error", message: String(e) }, 500);
  }
});
