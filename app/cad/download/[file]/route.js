// Tải bộ cài CAD: /cad/download/OneToolsCAD-Setup-1.0.0.exe?k=<mã cài>. Sai mã thì báo không tìm thấy.
// Trang cài ẩn và add-in (tự cập nhật) đều dùng đường dẫn này.
import { NextResponse } from "next/server";
import { callCad } from "../../../../lib/supabaseCad";
import { CAD_FILE, r2Ready, signCadFile } from "../../../../lib/r2Cad";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|zalo|telegram|skype/i;

export async function GET(request, { params }) {
  const { file } = await params;
  const code = new URL(request.url).searchParams.get("k") || "";
  if (!CAD_FILE.test(file || "") || !code) return new NextResponse("Not found", { status: 404, headers: HEADERS });

  const agent = request.headers.get("user-agent") || "";
  // Add-in tải bằng HttpClient nên không có chữ Mozilla. Bot xem trước link thì không tính lượt.
  const source = BOT.test(agent) ? null : /Mozilla\//.test(agent) ? "link" : "update";
  const { status } = await callCad("download", { code, file, source, country: request.headers.get("x-vercel-ip-country") });
  if (status === 404) return new NextResponse("Not found", { status: 404, headers: HEADERS });
  if (status !== 200 || !r2Ready()) return new NextResponse("Server is busy, please try again.", { status: 503, headers: HEADERS });

  const res = NextResponse.redirect(await signCadFile(file, "GET", 3600), 302);
  Object.entries(HEADERS).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}
