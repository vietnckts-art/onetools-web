// app/download/[file]/route.js
// Tải file cài đặt OneTools từ Cloudflare R2 qua link ký sẵn (presigned URL), hạn 1 giờ.
// Ví dụ: https://onetools-bim.com/download/OneTools-Setup-1.4.0.exe
// Cần: aws4fetch (package.json)
// Biến môi trường trên Vercel: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//
// MỚI (2026-12-02): ghi lượt tải vào download_events (qua RPC log_download) để thống kê:
//   'update' = add-in tự cập nhật (yêu cầu không đến từ trình duyệt)
//   'link'   = trình duyệt mở thẳng link, không qua nút trang chủ
//   Lượt bấm nút "Tải về" trên trang chủ đã được trang chủ ghi là 'web' -> route bỏ qua
//   (nhận ra nhờ header Referer là onetools-bim.com), tránh đếm trùng. Bot/crawler cũng bỏ qua.

import { NextResponse } from "next/server";
import { AwsClient } from "aws4fetch";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic"; // không cache link đã ký

const FILE_PATTERN = /^OneTools-Setup-(\d+\.\d+\.\d+)\.exe$/;
const BOT_PATTERN = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|zalo|telegram|skype|curl|wget|python|headless/i;

// SỬA (2026-12-06): tạo AwsClient lần đầu khi có yêu cầu tải (không tạo ở cấp module) — tạo ở cấp module
// thì `next build` thiếu biến R2 (VD bản Preview trên Vercel) báo "accessKeyId is a required option" và hỏng
// cả bản build. Trên Production (có đủ biến) hoạt động y như cũ.
let r2Client = null;
function getR2() {
  if (!r2Client) {
    r2Client = new AwsClient({
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
  }
  return r2Client;
}

function classify(request) {
  const ua = request.headers.get("user-agent") || "";
  const referer = request.headers.get("referer") || "";
  let refHost = "";
  try { refHost = referer ? new URL(referer).hostname : ""; } catch {}

  if (BOT_PATTERN.test(ua)) return { source: null };
  if (refHost.endsWith("onetools-bim.com")) return { source: null }; // nút trang chủ đã ghi 'web'
  if (!/Mozilla\//.test(ua)) return { source: "update" };            // add-in (HttpClient), không phải trình duyệt
  return { source: "link", refHost };
}

async function logDownload(request, version) {
  try {
    const { source, refHost } = classify(request);
    if (!source) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    await supabase.rpc("log_download", {
      p_version: version,
      p_source: source,
      p_country: request.headers.get("x-vercel-ip-country") || null,
      p_referrer: refHost || null,
    });
  } catch {
    // Thống kê lỗi thì bỏ qua - không bao giờ chặn việc tải file.
  }
}

export async function GET(request, { params }) {
  const { file } = await params;
  const m = FILE_PATTERN.exec(file || "");
  if (!m) {
    return new NextResponse("Not found", { status: 404 });
  }

  const url = new URL(
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${file}`
  );
  url.searchParams.set("X-Amz-Expires", "3600"); // 1 giờ

  const [signed] = await Promise.all([
    getR2().sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } }),
    logDownload(request, m[1]),
  ]);

  const res = NextResponse.redirect(signed.url, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
