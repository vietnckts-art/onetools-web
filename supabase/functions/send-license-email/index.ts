import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, serviceRoleKey);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const TYPE_DISPLAY_VI: Record<string, string> = {
  trial: "Dùng thử",
  dev_preview: "Dev Preview",
  pro: "Cá nhân Pro (Theo năm)",
  lifetime: "Cá nhân Vĩnh viễn",
  business: "Doanh nghiệp",
};

const TYPE_DISPLAY_EN: Record<string, string> = {
  trial: "Trial",
  dev_preview: "Dev Preview",
  pro: "Individual Pro (Annual)",
  lifetime: "Individual Lifetime",
  business: "Business",
};

async function sendLicenseEmail(
  toEmail: string,
  licenseKey: string,
  licenseType: string,
  expiresAt: string,
  isTeam: boolean,
  renewed: boolean,
): Promise<boolean> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) return false;

  const typeDisplayVi = TYPE_DISPLAY_VI[licenseType] ?? licenseType;
  const typeDisplayEn = TYPE_DISPLAY_EN[licenseType] ?? licenseType;
  const expiryDate = new Date(expiresAt);
  const isLifetime = expiryDate.getFullYear() >= 2090;
  const expiryTextVi = isLifetime ? "Vĩnh viễn - không hết hạn" : expiryDate.toLocaleDateString("vi-VN");
  const expiryTextEn = isLifetime ? "Lifetime - no expiry" : expiryDate.toLocaleDateString("en-US");

  // MỚI (2026-12-28): gói Team quản lý theo người - hướng dẫn người mua mời đồng nghiệp.
  const teamEn = isTeam
    ? `<p><b>Your Team plan covers 3 people, each with their own account on up to 2 computers.</b> Seats are managed by you.
       To add colleagues, sign in at <a href="https://www.onetools-bim.com/account">onetools-bim.com/account</a> and enter
       their email. They will not need a License Key.</p>`
    : "";
  const teamVi = isTeam
    ? `<p><b>Gói Team dành cho 3 người, mỗi người dùng tài khoản riêng trên tối đa 2 máy.</b> Bạn là người quản lý các suất.
       Để thêm đồng nghiệp, đăng nhập <a href="https://www.onetools-bim.com/account">onetools-bim.com/account</a> và nhập
       email của họ. Họ không cần nhập License Key.</p>`
    : "";

  // Song ngữ EN trước, VI sau - cùng pattern với các thông báo quan trọng khác trong add-in
  // (Strings.cs: BlockedError, BlockedForceUpdate...).
  const html = `
    <p>${renewed ? "Your <b>OneTools</b> Team plan has been renewed. Your members and activated computers are unchanged." : "Thank you for registering for <b>OneTools</b>!"}</p>
    <p>Here is your License information:</p>
    <ul>
      <li>License Key: <b style="font-size:18px;letter-spacing:2px;">${licenseKey}</b></li>
      <li>Type: ${typeDisplayEn}</li>
      <li>Expires: ${expiryTextEn}</li>
    </ul>
    <p>How to activate: open Revit → <b>ONE Tools</b> panel → <b>Info</b> section → click <b>Status</b> →
    paste your License Key above → click <b>Activate</b>.</p>
    ${teamEn}

    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />

    <p>${renewed ? "Gói Team <b>OneTools</b> của bạn đã được gia hạn. Thành viên và các máy đã kích hoạt giữ nguyên." : "Cảm ơn bạn đã đăng ký sử dụng <b>OneTools</b>!"}</p>
    <p>Dưới đây là thông tin License của bạn:</p>
    <ul>
      <li>License Key: <b style="font-size:18px;letter-spacing:2px;">${licenseKey}</b></li>
      <li>Loại: ${typeDisplayVi}</li>
      <li>Hạn sử dụng: ${expiryTextVi}</li>
    </ul>
    <p>Cách kích hoạt: mở Revit → panel <b>ONE Tools</b> → mục <b>Info</b> → bấm nút <b>Status</b> →
    dán License Key ở trên vào ô nhập → bấm <b>Kích hoạt</b>.</p>
    ${teamVi}

    <p style="color:#888;font-size:12px;margin-top:24px;">
      For any questions, contact / Mọi thắc mắc vui lòng liên hệ
      <a href="mailto:support@onetools-bim.com">support@onetools-bim.com</a>
    </p>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "OneTools <support@onetools-bim.com>",
        to: [toEmail],
        subject: "Thông tin License OneTools của bạn / Your OneTools License Information",
        html,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  try {
    const { license_id, renewed } = await req.json();

    if (!license_id) {
      return jsonResponse({ status: "error", message: "Thiếu license_id" }, 400);
    }

    const { data: license, error } = await supabase
      .from("licenses")
      .select("*")
      .eq("id", license_id)
      .single();

    if (error || !license || (!license.email && !(renewed === true && license.team_id))) {
      return jsonResponse({ status: "skipped", message: "Không có email để gửi." });
    }

    // Gói Team: email về đơn hàng luôn gửi cho NGƯỜI MUA, kể cả khi suất 1 đã nhường cho người khác.
    let recipient: string = license.email;
    if (license.team_id) {
      const { data: team } = await supabase
        .from("teams").select("buyer_user_id").eq("id", license.team_id).maybeSingle();
      if (team?.buyer_user_id) {
        const { data: buyer } = await supabase.auth.admin.getUserById(team.buyer_user_id);
        recipient = buyer?.user?.email ?? recipient;
      }
    }

    // LƯU Ý: KHÔNG đưa license.owner_name vào email - đây là trường ghi chú NỘI BỘ (admin tự quản lý
    // key thuộc tổ chức/cá nhân nào), không phải thông tin dành cho khách hàng xem.
    const sent = await sendLicenseEmail(
      recipient,
      license.license_key,
      license.license_type ?? "trial",
      license.expires_at,
      !!license.team_id,
      renewed === true,
    );

    return jsonResponse({ status: sent ? "ok" : "error" });
  } catch (e) {
    return jsonResponse({ status: "error", message: String(e) }, 500);
  }
});
