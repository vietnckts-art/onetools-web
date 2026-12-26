// Trang cài OneTools CAD, chỉ mở được khi có đúng mã trong đường dẫn. Không có link nào trên web trỏ tới.
// Trả HTML trực tiếp thay vì dùng page.jsx, vì app/layout.jsx gắn mã đo của Google và Facebook:
// các mã đó sẽ gửi địa chỉ trang (có mã cài) ra ngoài.
import { callCad } from "../../../lib/supabaseCad";

export const dynamic = "force-dynamic";

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const page = (title, body) => `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title><link rel="icon" href="/logo.png">
<style>
*{box-sizing:border-box}body{margin:0;background:#F4F2EE;color:#222;font:16px/1.55 -apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:48px 20px 64px}header{display:flex;align-items:center;gap:14px;margin-bottom:28px}
header img{width:44px;height:44px}h1{font-size:24px;margin:0}h2{font-size:17px;margin:32px 0 8px}
.card{background:#fff;border:1px solid #D9D5CC;border-radius:6px;padding:24px}
.ver{font-size:20px;font-weight:700}.dim{color:#6B6558;font-size:14.5px}
.btn{display:inline-block;margin-top:18px;background:#9A6A24;color:#fff;text-decoration:none;font-weight:600;padding:13px 24px;border-radius:4px}
.btn:hover,.btn:focus-visible{background:#7F561B}.notes{white-space:pre-wrap;margin:0}ol{margin:0;padding-left:22px}li{margin:6px 0}li b{white-space:nowrap}
.home{margin:36px 0 0;text-align:center}.home a{display:inline-block;border:1px solid #BDB6A8;border-radius:4px;padding:10px 20px;color:#222;text-decoration:none;font-weight:600;font-size:15px}.home a:hover,.home a:focus-visible{background:#fff;border-color:#9A6A24}
.hash{font:12.5px/1.5 Consolas,monospace;color:#6B6558;word-break:break-all;margin:6px 0 0}
</style></head><body><main><header><img src="/logo.png" alt=""><h1>OneTools CAD</h1></header>${body}<p class="home"><a href="https://www.onetools-bim.com/">Về trang chủ</a></p></main></body></html>`;

export async function GET(_request, { params }) {
  const { code } = await params;
  const { status, data } = /^[A-Za-z0-9-]{3,40}$/.test(code || "") ? await callCad("install-page", { code }) : { status: 404 };
  if (status === 404) return new Response(page("Không tìm thấy trang", "<p>Không tìm thấy trang này. Hãy xin lại đường dẫn mới từ người quản trị.</p>"), { status: 404, headers: HEADERS });
  if (status !== 200) return new Response(page("OneTools CAD", "<p>Máy chủ đang bận. Vui lòng tải lại trang sau ít phút.</p>"), { status: 503, headers: HEADERS });

  const r = data?.release;
  if (!r) return new Response(page("OneTools CAD", "<p>Chưa có bản cài nào được đăng.</p>"), { headers: HEADERS });
  const body = `
<div class="card">
  <div class="ver">Phiên bản ${esc(r.version)}</div>
  <div class="dim">AutoCAD ${esc(r.cad_versions)}, Windows 64-bit, ${esc(r.file_size_mb)} MB, đăng ngày ${esc(new Date(r.published_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }))}</div>
  <a class="btn" href="/cad/download/${encodeURIComponent(r.file_name)}?k=${code}">Tải bộ cài</a>
</div>
<h2>Cách cài</h2>
<ol>
  <li>Lưu bản vẽ và đóng mọi cửa sổ AutoCAD.</li>
  <li>Chạy file vừa tải. Windows sẽ hỏi quyền cài đặt.</li>
  <li>Mở AutoCAD, vào tab <b>OneTools</b> trên ribbon, bấm <b>Đăng nhập</b> rồi chọn <b>Tạo tài khoản</b>.</li>
</ol>
<p class="dim">Tài khoản mới được dùng 1 năm, trên tối đa 2 máy. Tài khoản này không dùng chung với OneTools cho Revit.</p>
${r.release_notes_vi ? `<h2>Nội dung bản này</h2><p class="notes">${esc(r.release_notes_vi)}</p>` : ""}
<h2>Mã kiểm tra file (SHA-256)</h2><p class="hash">${esc(r.sha256)}</p>`;
  return new Response(page("Cài OneTools CAD", body), { headers: HEADERS });
}
