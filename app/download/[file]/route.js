// app/download/[file]/route.js
// Tải file cài đặt OneTools từ Cloudflare R2 qua link ký sẵn (presigned URL), hạn 1 giờ.
// Ví dụ: https://onetools-bim.com/download/OneTools-Setup-1.4.0.exe
// Cần cài: npm i aws4fetch
// Biến môi trường trên Vercel: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET

import { NextResponse } from "next/server";
import { AwsClient } from "aws4fetch";

export const dynamic = "force-dynamic"; // không cache link đã ký

const FILE_PATTERN = /^OneTools-Setup-\d+\.\d+\.\d+\.exe$/;

const r2 = new AwsClient({
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  service: "s3",
  region: "auto",
});

export async function GET(_req, { params }) {
  const { file } = await params;
  if (!FILE_PATTERN.test(file || "")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const url = new URL(
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${file}`
  );
  url.searchParams.set("X-Amz-Expires", "3600"); // 1 giờ

  const signed = await r2.sign(new Request(url, { method: "GET" }), {
    aws: { signQuery: true },
  });

  const res = NextResponse.redirect(signed.url, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
