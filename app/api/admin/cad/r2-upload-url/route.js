// Cấp link ký sẵn để /admin/cad tải bộ cài thẳng lên R2. Chỉ admin của server CAD nhận được link.
import { NextResponse } from "next/server";
import { CAD_KEY, CAD_URL } from "../../../../../lib/supabaseCad";
import { r2Ready, signCadFile } from "../../../../../lib/r2Cad";

export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Chưa đăng nhập." }, 401);
  const check = await fetch(`${CAD_URL}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: { apikey: CAD_KEY, Authorization: auth, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  if (!check.ok || (await check.json()) !== true) return json({ error: "Không có quyền admin." }, 403);

  const { version } = await request.json().catch(() => ({}));
  if (!/^\d+\.\d+\.\d+$/.test(version || "")) return json({ error: "Số phiên bản phải có dạng 1.0.0" }, 400);
  if (!r2Ready()) return json({ error: "Thiếu biến môi trường R2 trên server." }, 500);

  const fileName = `OneToolsCAD-Setup-${version}.exe`;
  return json({ uploadUrl: await signCadFile(fileName, "PUT", 900), fileName });
}
