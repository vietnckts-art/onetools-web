import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, serviceRoleKey);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: object, statusCode = 200) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

/// Cho phép người dùng đã đăng nhập tài khoản "nhận" 1 License Key được cấp riêng (VD: admin tạo tay
/// qua SQL với email khác, hoặc chuyển nhượng từ đồng nghiệp) - gắn owner_user_id = tài khoản đang gọi,
/// TỪ CHỐI nếu Key đó đã thuộc về 1 tài khoản KHÁC (chống chiếm đoạt Key của người khác).
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");

    const { data: userData, error: userError } = await supabase.auth.getUser(jwt);
    if (userError || !userData.user) {
      return jsonResponse(
        { status: "error", code: "UNAUTHENTICATED", message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." },
        401
      );
    }

    const { license_key } = await req.json();
    if (!license_key) {
      return jsonResponse({ status: "error", code: "MISSING_LICENSE_KEY", message: "Thiếu License Key." }, 400);
    }

    const { data: license, error } = await supabase
      .from("licenses")
      .select("*")
      .eq("license_key", license_key)
      .single();

    if (error || !license) {
      return jsonResponse(
        { status: "error", code: "LICENSE_KEY_NOT_FOUND", message: "License Key không tồn tại." },
        404
      );
    }

    if (license.owner_user_id && license.owner_user_id !== userData.user.id) {
      return jsonResponse(
        {
          status: "error",
          code: "LICENSE_KEY_TAKEN",
          message: "License Key này đã thuộc về một tài khoản khác.",
        },
        403
      );
    }

    // MỚI (2026-12-28): suất trống của gói Team chỉ nhận qua link mời trong email (Edge Function team-members), không nhận
    // bằng key - tránh người đã bị đổi khỏi nhóm nhập lại key cũ.
    if (license.team_id && license.owner_user_id !== userData.user.id) {
      return jsonResponse(
        {
          status: "error",
          code: "TEAM_SEAT_KEY",
          message: "Key này thuộc gói Team. Hãy nhờ người mua gói mời email của bạn tại onetools-bim.com/account.",
        },
        403
      );
    }

    await supabase
      .from("licenses")
      .update({ owner_user_id: userData.user.id })
      .eq("id", license.id);

    return jsonResponse({ status: "ok" });
  } catch (e) {
    return jsonResponse({ status: "error", code: "INTERNAL_ERROR", message: String(e) }, 500);
  }
});
