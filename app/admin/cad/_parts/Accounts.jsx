"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseCad } from "../../../../lib/supabaseCad";
import { day, time } from "./shared";

const supabase = supabaseCad();
const DAY = 86400000;
const left = (iso) => Math.ceil((new Date(iso) - Date.now()) / DAY);
const FILTERS = {
  all: ["Tất cả", () => true],
  active: ["Còn hạn", (r) => r.status === "active" && left(r.expires_at) > 0],
  soon: ["Sắp hết hạn (30 ngày)", (r) => r.status === "active" && left(r.expires_at) > 0 && left(r.expires_at) <= 30],
  expired: ["Hết hạn", (r) => r.status === "active" && left(r.expires_at) <= 0],
  revoked: ["Đã khóa", (r) => r.status === "revoked"],
};

export default function Accounts() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [find, setFind] = useState("");

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc("admin_accounts");
    setError(e ? "Chưa đọc được dữ liệu: " + e.message : "");
    setRows(data || []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (name, args) => {
    const { error: e } = await supabase.rpc(name, args);
    if (e) alert("Lỗi: " + e.message);
    load();
  };
  const update = (r, change) => run("admin_update_license", { p_license: r.id, p_status: null, p_max_seats: null, p_note: null, ...change });

  const extend = (r) => {
    const days = prompt(`Gia hạn ${r.email} thêm bao nhiêu ngày? Tính từ hạn hiện tại, hoặc từ hôm nay nếu đã hết hạn.`, "365");
    if (days === null) return;
    if (!/^\d+$/.test(days.trim())) return alert("Hãy nhập số ngày.");
    run("admin_extend", { p_license: r.id, p_days: Number(days) });
  };
  const seats = (r) => {
    const n = prompt(`Số máy cho ${r.email}`, r.max_seats);
    if (n === null) return;
    if (!/^\d+$/.test(n.trim())) return alert("Hãy nhập số máy.");
    update(r, { p_max_seats: Number(n) });
  };
  const note = (r) => {
    const text = prompt(`Ghi chú cho ${r.email} (chỉ admin thấy)`, r.note || "");
    if (text !== null) update(r, { p_note: text });
  };
  const toggle = (r) => {
    const lock = r.status === "active";
    if (lock && !confirm(`Khóa ${r.email}? Máy đang mở AutoCAD bị khóa ở lần kiểm tra kế tiếp (tối đa 4 giờ), máy mất mạng tối đa 3 ngày.`)) return;
    update(r, { p_status: lock ? "revoked" : "active" });
  };

  if (loading) return <p>Đang tải...</p>;
  const text = find.trim().toLowerCase();
  const shown = rows.filter(FILTERS[filter][1]).filter((r) => !text || [r.email, r.note, r.license_key, ...r.seats.map((s) => s.name)].some((v) => (v || "").toLowerCase().includes(text)));

  return (
    <div>
      {error && <p className="acq-error">{error}</p>}
      <div className="acq-toolbar">
        <div className="acq-seg">
          {Object.entries(FILTERS).map(([k, [label, test]]) => (
            <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{label} ({rows.filter(test).length})</button>
          ))}
        </div>
        <button className="acq-btn" onClick={load}>↻ Tải lại</button>
        <input className="lic-search" placeholder="Tìm email, tên máy, ghi chú..." value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <table className="admin-table">
        <thead><tr><th>Email</th><th>Trạng thái</th><th>Dùng đến</th><th>Máy</th><th>Đăng ký</th><th></th></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><td colSpan={6} className="acq-empty">Không có tài khoản nào</td></tr>}
          {shown.map((r) => {
            const d = left(r.expires_at);
            return (
              <tr key={r.id}>
                <td className="wrap">{r.email}{r.note && <div className="acq-small">{r.note}</div>}</td>
                <td>{r.status === "revoked" ? <span className="lic-red">Đã khóa</span> : d <= 0 ? <span className="lic-red">Hết hạn</span> : "Còn hạn"}</td>
                <td>{day(r.expires_at)}<div className={d <= 30 ? "lic-amber" : "acq-small"}>{d > 0 ? `còn ${d} ngày` : ""}</div></td>
                <td>
                  <div className="acq-small">{r.seats.length} / {r.max_seats} máy</div>
                  {r.seats.map((s) => (
                    <div key={s.id} className="seat" title={`${s.cad_version || ""}\nLần cuối: ${time(s.last_seen_at)}`}>
                      {s.name || "Máy chưa rõ tên"} · {s.app_version || "?"} · {day(s.last_seen_at)}
                      <button title="Gỡ máy này" aria-label={`Gỡ máy ${s.name || ""}`} onClick={() => confirm(`Gỡ máy ${s.name || ""} khỏi ${r.email}? Nếu còn chỗ, máy đó tự vào lại khi mở AutoCAD.`) && run("admin_remove_seat", { p_seat: s.id })}>✕</button>
                    </div>
                  ))}
                </td>
                <td>{day(r.created_at)}</td>
                <td className="actions">
                  <button onClick={() => extend(r)}>Gia hạn</button>
                  <button onClick={() => seats(r)}>Số máy</button>
                  <button onClick={() => note(r)}>Ghi chú</button>
                  <button className={r.status === "active" ? "danger" : ""} onClick={() => toggle(r)}>{r.status === "active" ? "Khóa" : "Mở khóa"}</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
