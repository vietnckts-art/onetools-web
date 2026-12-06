// app/api/admin/r2-upload-url/route.js
// MỚI (2026-12-02): cấp link ký sẵn (presigned PUT, hạn 15 phút) để trang /admin upload file cài đặt
// THẲNG lên Cloudflare R2 từ trình duyệt (file 30-40 MB vượt giới hạn 4,5 MB body của Vercel nên
// không đi qua server). Chỉ admin (profiles.is_admin) mới nhận được link.
// Cần: npm i aws4fetch
// Biến môi trường: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   (token R2 phải có quyền Object Read & Write trên bucket)

import { NextResponse } from "next/server";
import { AwsClient } from "aws4fetch";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

// SỬA (2026-12-06): tạo AwsClient bên trong hàm xử lý thay vì ở cấp module — tạo ở cấp module thì lúc
// `next build` (VD bản Preview trên Vercel không có biến R2) sẽ báo "accessKeyId is a required option" và
// làm hỏng cả bản build.
function getR2() {
  return new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
}

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  // 1. Xác thực admin bằng access token Supabase của người đang đăng nhập /admin
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "Chưa đăng nhập." }, 401);

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } }
  );
  const { data: isAdmin, error: adminErr } = await supabase.rpc("is_admin");
  if (adminErr || isAdmin !== true) return json({ error: "Không có quyền admin." }, 403);

  // 2. Kiểm tra số phiên bản
  let body = {};
  try { body = await request.json(); } catch {}
  const version = String(body.version || "").trim();
  if (!VERSION_PATTERN.test(version)) {
    return json({ error: "Số phiên bản phải có dạng 1.5.0" }, 400);
  }

  if (
    !process.env.R2_ACCOUNT_ID ||
    !process.env.R2_BUCKET ||
    !process.env.R2_ACCESS_KEY_ID ||
    !process.env.R2_SECRET_ACCESS_KEY
  ) {
    return json({ error: "Thiếu biến môi trường R2 trên server." }, 500);
  }

  // 3. Ký link PUT tới R2. Tên file trên R2 = tên khách nhận được khi tải về.
  const fileName = `OneTools-Setup-${version}.exe`;
  const url = new URL(
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${fileName}`
  );
  url.searchParams.set("X-Amz-Expires", "900"); // 15 phút

  const signed = await getR2().sign(new Request(url, { method: "PUT" }), {
    aws: { signQuery: true },
  });

  return json({ uploadUrl: signed.url, fileName });
}
