"use client";

// Sao chép ngày 27/12/2026 từ app/admin/page.jsx (trang quản trị bản Revit), để sửa bên này không ảnh hưởng bên kia.

export const day = (iso) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "—");
export const time = (iso) => (iso ? new Date(iso).toLocaleString("vi-VN") : "—");

export const UNKNOWN = "(chưa rõ)";

// ĐỔI (2026-11-23): bỏ emoji cờ (Windows không vẽ được, hiện thành "VN VN") -> "VN · Việt Nam".
let _regionNames = null;
export function countryLabel(code) {
  if (!code || code === UNKNOWN) return code || "—";
  const c = code.toUpperCase();
  try {
    if (!_regionNames) _regionNames = new Intl.DisplayNames(["vi"], { type: "region" });
    const name = _regionNames.of(c);
    return name && name !== c ? `${c} · ${name}` : c;
  } catch (e) {
    return c;
  }
}

export function countBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r) || UNKNOWN;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

// ĐỔI (2026-11-23, user: "rối quá"): bảng dạng thẻ có tiêu đề nền xám, dòng xen kẽ màu, thanh % trực quan;
// ô tổng số dạng thẻ lớn; tuỳ chọn ẩn lượt "(chưa rõ)" (lượt tải trước khi có theo dõi nguồn).
export function CountTable({ title, rows, isCountry, note, unit = "lượt" }) {
  const total = rows.reduce((n, r) => n + r[1], 0);
  const max = rows.reduce((m, r) => Math.max(m, r[1]), 0);
  return (
    <div className="acq-card">
      <div className="acq-card-head">
        <span>{title}</span>
        <span className="acq-card-total">{total} {unit}</span>
      </div>
      {note && <div className="acq-card-note">{note}</div>}
      <table className="acq-table">
        <tbody>
          {rows.length === 0 && (
            <tr><td className="acq-empty" colSpan={3}>Chưa có dữ liệu</td></tr>
          )}
          {rows.map(([k, n]) => {
            const pct = total ? Math.round((n * 100) / total) : 0;
            return (
              <tr key={k} className={k === UNKNOWN ? "acq-unknown" : ""}>
                <td className="acq-label">
                  <div>{isCountry ? countryLabel(k) : k}</div>
                  <div className="acq-bar"><div style={{ width: (max ? (n * 100) / max : 0) + "%" }} /></div>
                </td>
                <td className="acq-num">{n}</td>
                <td className="acq-pct">{pct}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const TZ_COUNTRIES = {
  "SE Asia Standard Time": ["VN", "TH", "KH", "LA", "ID"],
  "India Standard Time": ["IN", "LK"],
  "Sri Lanka Standard Time": ["LK"],
  "Singapore Standard Time": ["SG", "MY", "PH", "ID", "BN"],
  "China Standard Time": ["CN", "HK", "MO"],
  "Taipei Standard Time": ["TW"],
  "Tokyo Standard Time": ["JP"],
  "Korea Standard Time": ["KR"],
  "Myanmar Standard Time": ["MM"],
  "Bangladesh Standard Time": ["BD"],
  "Pakistan Standard Time": ["PK"],
  "Arabian Standard Time": ["AE", "OM"],
  "Arab Standard Time": ["SA", "KW", "QA", "BH"],
  "GMT Standard Time": ["GB", "IE", "PT"],
  "AUS Eastern Standard Time": ["AU"],
  "E. Australia Standard Time": ["AU"],
  "Cen. Australia Standard Time": ["AU"],
  "AUS Central Standard Time": ["AU"],
  "W. Australia Standard Time": ["AU"],
  "Tasmania Standard Time": ["AU"],
  "New Zealand Standard Time": ["NZ"],
  "Eastern Standard Time": ["US", "CA"],
  "Central Standard Time": ["US", "CA"],
  "Mountain Standard Time": ["US", "CA"],
  "US Mountain Standard Time": ["US"],
  "Pacific Standard Time": ["US", "CA"],
  "Alaskan Standard Time": ["US"],
  "Hawaiian Standard Time": ["US"],
};

// Trả về { code, guessed, region } cho 1 lượt đăng ký.
export function signupCountryInfo(r) {
  if (r.country) return { code: r.country.toUpperCase(), guessed: false };      // đăng ký web: theo IP
  const region = r.os_region ? r.os_region.toUpperCase() : null;
  const plausible = TZ_COUNTRIES[r.time_zone || ""];
  if (!plausible) return { code: region, guessed: false };                      // múi giờ lạ: giữ vùng Windows
  if (region && plausible.includes(region)) return { code: region, guessed: false };
  return { code: plausible[0], guessed: true, region };                         // vùng Windows không khớp múi giờ
}

export const adminStyles = `
  /* ĐỔI (2026-11-23): giao diện SÁNG cho dễ nhìn. Bảng màu:
     nền trang #F4F2EE · thẻ/bảng trắng · tiêu đề bảng #ECE9E3 · dòng xen kẽ #F8F7F4 · viền #D9D5CC
     chữ #222 · chữ phụ #6B6558 · chữ mờ #8A8478 · nhấn (đồng) #A06C28 · nút chính nền #B98236 chữ trắng. */
  .admin-root { min-height: 100vh; background: #F4F2EE; color: #222; font-family: -apple-system, "Segoe UI", sans-serif; font-size: 15px; }
  /* mọi tab căn giữa trang, rộng tối đa 1200px; viền ngang vẫn tràn hết chiều rộng. */
  .admin-header { display: flex; justify-content: space-between; align-items: center; padding: 22px max(32px, calc((100% - 1200px) / 2)); background: #FFFFFF; border-bottom: 1px solid #E8E5DF; }
  .admin-header h1 { font-size: 21px; margin: 0; color: #222; }
  .admin-tabs { display: flex; gap: 2px; padding: 0 max(24px, calc((100% - 1200px) / 2)); background: #FFFFFF; border-bottom: 1px solid #D9D5CC; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: thin; }
  .admin-tabs button { flex: 0 0 auto; white-space: nowrap; padding: 13px 14px 11px; background: transparent; border: none; color: #3F3A31; cursor: pointer; font-size: 15px; font-weight: 500; border-bottom: 3px solid transparent; border-radius: 4px 4px 0 0; transition: background 0.15s, color 0.15s; }
  .admin-tabs button:hover { color: #111; background: #F4F1EA; }
  .admin-tabs button.active { color: #8A5A1C; background: #FBF4E8; border-bottom-color: #B98236; font-weight: 700; }
  .admin-main { padding: 32px 32px 60px; max-width: 1200px; margin: 0 auto; box-sizing: border-box; }
  .btn-primary { background: #B98236; color: #FFFFFF; border: none; padding: 11px 20px; font-weight: 600; cursor: pointer; font-size: 14.5px; margin-bottom: 20px; border-radius: 4px; }
  .btn-primary:hover { background: #A06C28; }
  .btn-primary:disabled { opacity: 0.6; cursor: default; }
  .btn-ghost { background: #FFFFFF; color: #222; border: 1px solid #D9D5CC; padding: 11px 20px; cursor: pointer; font-size: 14.5px; border-radius: 4px; }
  .btn-ghost:hover { background: #F1EEE8; }
  .admin-table { width: 100%; border-collapse: collapse; font-size: 15px; margin-top: 8px; background: #FFFFFF; border: 1px solid #D9D5CC; }
  .admin-table th { text-align: left; padding: 12px; background: #ECE9E3; border-bottom: 1px solid #D9D5CC; color: #6B6558; font-weight: 600; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; }
  .admin-table td { padding: 12px; border-bottom: 1px solid #E8E5DF; }
  .admin-table tbody tr:nth-child(even) td { background: #F8F7F4; }
  .admin-table tbody tr:hover td { background: #F1EEE8; }
  .admin-table .mono { font-family: monospace; color: #6B6558; }
  /* SỬA (2026-12-06): ô nút giữ kiểu ô bảng (display flex trên <td> làm lệch nền dòng và vỡ hàng khi cuộn ngang). */
  .admin-table .actions { white-space: nowrap; }
  .admin-table .actions button + button { margin-left: 8px; }
  .admin-table .actions button { background: #FFFFFF; border: 1px solid #D9D5CC; color: #222; padding: 5px 10px; cursor: pointer; font-size: 13.5px; border-radius: 4px; }
  .admin-table .actions button:hover { background: #F1EEE8; }
  .admin-table .actions button.danger { color: #C0392B; border-color: #E9C3BE; }
  .admin-form { border: 1px solid #D9D5CC; background: #FFFFFF; padding: 24px; margin-bottom: 24px; border-radius: 6px; }
  .form-row { margin-bottom: 14px; }
  .form-row label { display: block; font-size: 13.5px; color: #6B6558; margin-bottom: 6px; }
  .form-row input, .form-row textarea { width: 100%; padding: 9px 11px; background: #FFFFFF; border: 1px solid #D9D5CC; color: #222; font-size: 15px; box-sizing: border-box; font-family: inherit; border-radius: 4px; }
  .form-row input:focus, .form-row textarea:focus { outline: none; border-color: #B98236; box-shadow: 0 0 0 2px rgba(185,130,54,0.18); }
  .form-row textarea { resize: vertical; min-height: 60px; }
  .form-row.checkbox label { display: flex; align-items: center; gap: 8px; font-size: 14.5px; color: #222; }
  .form-row.checkbox input { width: auto; }
  .form-actions { display: flex; gap: 10px; margin-top: 18px; }
  .acq-muted { color: #8A8478; font-size: 14px; }
  .acq-toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
  .acq-seg { display: inline-flex; border: 1px solid #D9D5CC; background: #FFFFFF; border-radius: 4px; overflow: hidden; }
  .acq-seg button { background: transparent; color: #444; border: none; border-right: 1px solid #D9D5CC; padding: 9px 18px; font-size: 14.5px; cursor: pointer; }
  .acq-seg button:last-child { border-right: none; }
  .acq-seg button.on { background: #B98236; color: #FFFFFF; font-weight: 600; }
  .acq-btn { background: #FFFFFF; color: #222; border: 1px solid #D9D5CC; padding: 9px 18px; font-size: 14.5px; cursor: pointer; border-radius: 4px; }
  .acq-btn:hover { background: #F1EEE8; }
  .acq-check { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; color: #444; margin-left: auto; cursor: pointer; }
  .acq-error { font-size: 13px; color: #C0392B; }
  .acq-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 8px; }
  .acq-kpi { background: #FFFFFF; border: 1px solid #D9D5CC; border-left: 4px solid #B98236; padding: 18px 20px; border-radius: 6px; }
  .acq-kpi-label { font-size: 13px; color: #6B6558; text-transform: uppercase; letter-spacing: 0.05em; }
  .acq-kpi-value { font-size: 36px; font-weight: 700; margin: 4px 0 2px; color: #222; }
  .acq-kpi-sub { font-size: 13px; color: #8A8478; }
  .acq-section { margin: 32px 0 12px; font-size: 18px; font-weight: 600; color: #A06C28; padding-bottom: 6px; border-bottom: 1px solid #D9D5CC; }
  .acq-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .acq-card { background: #FFFFFF; border: 1px solid #D9D5CC; overflow: hidden; border-radius: 6px; }
  .acq-card-head { display: flex; justify-content: space-between; align-items: center; background: #ECE9E3; padding: 12px 16px; font-weight: 600; font-size: 15.5px; color: #222; }
  .acq-card-total { font-weight: 400; font-size: 13.5px; color: #6B6558; }
  .acq-card-note { font-size: 13px; color: #8A8478; padding: 8px 16px 0; }
  .acq-table { width: 100%; border-collapse: collapse; font-size: 15px; }
  .acq-table td { padding: 11px 16px; border-top: 1px solid #E8E5DF; vertical-align: middle; }
  .acq-table tbody tr:nth-child(even) td { background: #F8F7F4; }
  .acq-table tbody tr:hover td { background: #F1EEE8; }
  .acq-table th { text-align: left; padding: 11px 16px; background: #ECE9E3; color: #6B6558; font-weight: 600; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; }
  .acq-label { width: 100%; }
  .acq-bar { height: 5px; background: #ECE9E3; margin-top: 6px; border-radius: 3px; overflow: hidden; }
  .acq-bar > div { height: 100%; background: #B98236; }
  .acq-num { text-align: right; font-weight: 600; width: 60px; }
  .acq-pct { text-align: right; width: 60px; color: #8A8478; font-size: 14px; }
  .acq-unknown td { color: #8A8478; font-style: italic; }
  .acq-unknown .acq-bar > div { background: #C8C3B8; }
  .acq-empty { color: #8A8478; text-align: center; padding: 16px !important; }
  .acq-mono { font-family: monospace; color: #444; font-size: 14px; }
  .acq-small { font-size: 13.5px; color: #6B6558; }
  .acq-nowrap { white-space: nowrap; }
  .acq-tag { display: inline-block; padding: 3px 10px; font-size: 13.5px; border: 1px solid #D9D5CC; background: #F4F2EE; border-radius: 10px; }
  .acq-tag.web { color: #1F5F8B; border-color: #B9D3E6; background: #EAF3FA; }
  .acq-tag.addin { color: #8A5A1C; border-color: #E6CFA8; background: #FBF3E6; }
  .acq-tag.src { color: #2E6B37; border-color: #BFDDC3; background: #ECF6EE; }
  .acq-help { margin-top: 26px; font-size: 14px; color: #6B6558; }
  .acq-help summary { cursor: pointer; }
  .acq-guess { color: #8A8478; font-style: italic; border-bottom: 1px dotted #B9B3A6; cursor: help; }
  .lic-kpi { cursor: pointer; transition: box-shadow 0.15s; }
  .lic-kpi:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
  .lic-kpi.on { border-color: #B98236; box-shadow: 0 0 0 1px #B98236; }
  .lic-types { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .lic-type { display: inline-block; padding: 2px 8px; font-size: 12px; font-weight: 600; border-radius: 10px; border: 1px solid #D9D5CC; background: #F4F2EE; color: #6B6558; letter-spacing: 0.03em; }
  .lic-type.trial { color: #1F5F8B; border-color: #B9D3E6; background: #EAF3FA; }
  .lic-type.pro { color: #2E6B37; border-color: #BFDDC3; background: #ECF6EE; }
  .lic-type.business { color: #6A3D8F; border-color: #D8C6E8; background: #F4EEFA; }
  .lic-type.lifetime { color: #8A5A1C; border-color: #E6CFA8; background: #FBF3E6; }
  .lic-soon { margin-top: 8px; font-size: 13px; color: #C0392B; }
  .lic-red { color: #C0392B; font-weight: 600; }
  .lic-amber { color: #B9770E; font-weight: 600; }
  .lic-search { padding: 9px 12px; border: 1px solid #D9D5CC; border-radius: 4px; font-size: 14.5px; min-width: 260px; margin-left: auto; font-family: inherit; }
  .lic-search:focus { outline: none; border-color: #B98236; }
  .acq-help div { margin-top: 8px; line-height: 1.8; padding: 10px 14px; background: #FFFFFF; border: 1px solid #E8E5DF; border-radius: 6px; }
  @media (max-width: 760px) { .acq-grid, .acq-kpis { grid-template-columns: 1fr; } }

  /* SỬA (2026-12-06): giao diện ĐIỆN THOẠI cho mọi tab.
     - Thanh tab: 1 hàng, vuốt ngang (trước đây 8 tab rớt dòng thành lưới lộn xộn).
     - Mọi bảng: cuộn ngang trong khung, chữ không xuống dòng từng chữ (trước đây cột bên phải bị cắt mất
       và tiêu đề như ƯU ĐÃI ĐẶC BIỆT bị bẻ mỗi chữ một dòng). Ô nội dung dài (class wrap) vẫn
       xuống dòng nhưng giữ bề rộng tối thiểu để dễ đọc.
     - Thu nhỏ lề, tiêu đề, số KPI cho vừa màn hình. Giao diện máy tính giữ nguyên. */
  @media (max-width: 760px) {
    .admin-header { padding: 12px 16px; }
    .admin-header h1 { font-size: 18px; }
    .admin-header button { padding: 7px 12px; font-size: 14px; }
    .admin-tabs {
      flex-wrap: nowrap; overflow-x: auto; gap: 0; padding: 0 8px;
      -webkit-overflow-scrolling: touch; scrollbar-width: none;
    }
    .admin-tabs::-webkit-scrollbar { display: none; }
    .admin-tabs button { flex: 0 0 auto; white-space: nowrap; padding: 12px 12px; font-size: 14.5px; }
    .admin-main { padding: 16px 12px 48px; }
    .admin-form { padding: 16px; }
    .form-actions { flex-wrap: wrap; }

    .admin-table, .acq-table.acq-list {
      display: block; width: auto; max-width: 100%; overflow-x: auto;
      -webkit-overflow-scrolling: touch; font-size: 14px;
    }
    .admin-table th, .admin-table td, .acq-list th, .acq-list td { white-space: nowrap; padding: 10px 12px; }
    .admin-table th, .acq-list th { font-size: 12px; }
    .admin-table td.wrap { white-space: normal; min-width: 200px; }
    /* Khung thẻ giữ overflow: hidden (bảng danh sách tự cuộn ngang bên trong). Bảng "Lượt tải về"
       (Theo nguồn / Theo quốc gia): tên nguồn dài tự xuống dòng thay vì đẩy cột số ra ngoài khung. */
    .acq-label { word-break: break-word; overflow-wrap: anywhere; }
    .acq-table:not(.acq-list) td { padding: 10px 12px; }
    .acq-num, .acq-pct { width: 44px; }

    .acq-kpi { padding: 14px 16px; }
    .acq-kpi-value { font-size: 28px; }
    .acq-toolbar { gap: 8px; }
    .acq-check { margin-left: 0; }
    .lic-search { min-width: 0; width: 100%; margin-left: 0; }
  }

  .seat { white-space: nowrap; font-size: 13.5px; }
  .seat button { border: none; background: none; color: #C0392B; cursor: pointer; font-size: 13.5px; padding: 2px 6px; }
  .link-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .link-row input { flex: 1 1 340px; padding: 10px 11px; border: 1px solid #D9D5CC; border-radius: 4px; font: 14px Consolas, monospace; color: #222; background: #FAF9F6; }
  .link-row button, .form-actions button { margin: 0; }
  .login { max-width: 380px; margin: 12vh auto 0; }
`;
