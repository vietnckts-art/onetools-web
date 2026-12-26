import { createClient } from "@supabase/supabase-js";

// Server của OneTools CAD: dự án Supabase riêng, không dùng chung với bản Revit (lib/supabaseClient.js).
// Hai giá trị này là công khai (nằm sẵn trong add-in), dữ liệu được bảo vệ bằng quyền trên server.
export const CAD_URL = process.env.NEXT_PUBLIC_CAD_SUPABASE_URL || "https://urqwhfrhknlkdeefzazt.supabase.co";
export const CAD_KEY = process.env.NEXT_PUBLIC_CAD_SUPABASE_KEY || "sb_publishable_H76tigbKJRn4bqI_T3rZHg_1YTtGrqg";

// storageKey riêng, để đăng nhập /admin/cad không làm mất phiên của /admin.
let client = null;
export function supabaseCad() {
  client ??= createClient(CAD_URL, CAD_KEY, { auth: { storageKey: "onetools-cad-admin" } });
  return client;
}

// Gọi Edge Function "cad" từ phía server của website.
export async function callCad(action, body) {
  const res = await fetch(`${CAD_URL}/functions/v1/cad/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CAD_KEY },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
