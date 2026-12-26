"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseCad } from "../../../../lib/supabaseCad";
import { CountTable, countBy, countryLabel, signupCountryInfo, time } from "./shared";

const supabase = supabaseCad();

export default function Sources() {
  const [days, setDays] = useState(30);
  const [downloads, setDownloads] = useState([]);
  const [signups, setSignups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const [dl, su] = await Promise.all([
      supabase.from("download_events").select("created_at, version, country").eq("source", "link").gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
      supabase.from("signup_events").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    ]);
    setError(dl.error || su.error ? "Chưa đọc được dữ liệu: " + (dl.error || su.error).message : "");
    setDownloads(dl.data || []);
    setSignups(su.data || []);
    setLoading(false);
  }, [days]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="acq">
      <div className="acq-toolbar">
        <span className="acq-muted">Khoảng thời gian</span>
        <div className="acq-seg">{[7, 30, 90].map((d) => <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)}>{d} ngày</button>)}</div>
        <button className="acq-btn" onClick={load}>↻ Tải lại</button>
      </div>
      {error && <p className="acq-error">{error}</p>}
      {loading ? <p className="acq-muted">Đang tải...</p> : (
        <>
          <div className="acq-kpis" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
            <div className="acq-kpi"><div className="acq-kpi-label">Tải từ link cài</div><div className="acq-kpi-value">{downloads.length}</div><div className="acq-kpi-sub">{days} ngày qua</div></div>
            <div className="acq-kpi"><div className="acq-kpi-label">Đăng ký mới</div><div className="acq-kpi-value">{signups.length}</div><div className="acq-kpi-sub">{days} ngày qua</div></div>
          </div>
          <div className="acq-section">Theo quốc gia</div>
          <div className="acq-grid">
            <CountTable title="Lượt tải" rows={countBy(downloads, (r) => r.country)} isCountry />
            <CountTable title="Đăng ký" rows={countBy(signups, (r) => signupCountryInfo(r).code)} isCountry note="Theo vùng cài trong Windows; vùng không khớp múi giờ thì đoán theo múi giờ." />
          </div>
          <div className="acq-section">Đăng ký gần đây</div>
          <div className="acq-card">
            <table className="acq-table acq-list">
              <thead><tr><th>Thời gian</th><th>Email</th><th>Quốc gia</th><th>Ngôn ngữ / múi giờ</th><th>AutoCAD</th><th>OneTools</th></tr></thead>
              <tbody>
                {signups.length === 0 && <tr><td className="acq-empty" colSpan={6}>Chưa có lượt đăng ký</td></tr>}
                {signups.slice(0, 200).map((r) => {
                  const c = signupCountryInfo(r);
                  return (
                    <tr key={r.id}>
                      <td className="acq-nowrap">{time(r.created_at)}</td><td className="acq-mono">{r.email}</td>
                      <td>{c.guessed ? <span className="acq-guess" title={`Đoán theo múi giờ (${r.time_zone}). Vùng Windows ghi: ${c.region || "trống"}`}>{countryLabel(c.code)} ?</span> : countryLabel(c.code)}</td>
                      <td className="acq-small">{[r.os_language, r.time_zone].filter(Boolean).join(" · ") || "—"}</td><td>{r.cad_version || "—"}</td><td>{r.app_version || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
