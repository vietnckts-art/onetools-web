"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseCad } from "../../../../lib/supabaseCad";
import { day } from "./shared";

const supabase = supabaseCad();
const EMPTY = { version: "", cad_versions: "2025 · 2026 · 2027", release_notes_vi: "", release_notes_en: "", is_latest: true };

async function sha256Hex(file) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function uploadInstaller(file, version, onProgress) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Phiên đăng nhập đã hết, hãy đăng nhập lại.");
  const res = await fetch("/api/admin/cad/r2-upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ version }),
  });
  const info = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(info.error || `Không lấy được link tải lên (HTTP ${res.status}).`);
  // fetch không báo tiến độ tải lên nên dùng XMLHttpRequest.
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", info.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded * 100) / e.total));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 từ chối file (HTTP ${xhr.status}).`)));
    xhr.onerror = () => reject(new Error("Lỗi mạng khi tải lên R2 (kiểm tra CORS của bucket)."));
    xhr.send(file);
  });
  return info.fileName;
}

function InstallLink() {
  const [config, setConfig] = useState(null);
  const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("app_config").select("install_code, install_code_changed_at").eq("id", 1).single();
    if (error) setNote("Lỗi: " + error.message);
    else setConfig(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const link = config ? `${window.location.origin}/cad/${config.install_code}` : "";

  const change = async () => {
    const code = prompt("Đuôi link mới (chữ không dấu, số, dấu gạch ngang). Link cũ hết tác dụng ngay.", config.install_code)?.trim();
    if (!code || code === config.install_code) return;
    const { error } = await supabase.rpc("admin_set_install_code", { p_code: code });
    setNote(error ? "Lỗi: " + error.message : "Đã đổi link.");
    load();
  };

  return (
    <div className="admin-form">
      <h3 style={{ marginTop: 0 }}>Link cài đặt</h3>
      <p style={{ fontSize: 14, color: "#6B6558", marginTop: 0 }}>
        Gửi link này cho người cần cài. Trang luôn hiện bản mới nhất và không xuất hiện trên website.
      </p>
      <div className="link-row">
        <input readOnly value={link} aria-label="Link cài đặt" onFocus={(e) => e.target.select()} />
        <button className="btn-primary" disabled={!link} onClick={async () => { await navigator.clipboard.writeText(link); setNote("Đã sao chép."); }}>Sao chép link</button>
        <button className="btn-ghost" disabled={!link} onClick={change}>Đổi đuôi link</button>
      </div>
      <p style={{ fontSize: 13, color: "#6B6558", margin: "10px 0 0" }}>{note || (config ? `Dùng từ ${day(config.install_code_changed_at)}` : "")}</p>
    </div>
  );
}

function MinVersion() {
  const [value, setValue] = useState(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    supabase.from("app_config").select("min_version").eq("id", 1).single().then(({ data }) => setValue(data?.min_version || ""));
  }, []);
  const save = async () => {
    const v = value.trim();
    if (v && !/^\d+\.\d+\.\d+$/.test(v)) return setNote("Số phiên bản phải có dạng 1.0.0");
    if (v && !confirm(`Máy đang dùng bản thấp hơn ${v} sẽ bị khóa cho tới khi cập nhật. Tiếp tục?`)) return;
    const { error } = await supabase.rpc("admin_set_min_version", { p_min: v, p_vi: "", p_en: "" });
    setNote(error ? "Lỗi: " + error.message : "Đã lưu.");
  };
  return (
    <details className="acq-help" style={{ marginBottom: 24 }}>
      <summary>Bắt buộc cập nhật</summary>
      <div>
        Khóa các máy đang dùng bản thấp hơn:{" "}
        <input value={value ?? ""} onChange={(e) => setValue(e.target.value)} placeholder="để trống = không bắt buộc" style={{ padding: "6px 8px", border: "1px solid #D9D5CC", borderRadius: 4 }} />{" "}
        <button className="btn-ghost" style={{ padding: "6px 14px" }} disabled={value === null} onClick={save}>Lưu</button> {note}
      </div>
    </details>
  );
}

export default function Releases() {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fileKey, setFileKey] = useState(0);

  const load = useCallback(async () => {
    const [list, st] = await Promise.all([
      supabase.from("releases").select("*").order("published_at", { ascending: false }),
      supabase.rpc("admin_version_stats"),
    ]);
    if (list.error || st.error) setMessage("Lỗi: " + (list.error || st.error).message);
    setRows(list.data || []);
    setStats(Object.fromEntries((st.data || []).map((r) => [r.ver, r])));
  }, []);
  useEffect(() => { load(); }, [load]);

  const reset = () => { setForm(EMPTY); setEditing(null); setFile(null); setFileKey((k) => k + 1); };

  const save = async () => {
    const version = form.version.trim();
    if (!/^\d+\.\d+\.\d+$/.test(version)) return setMessage("Số phiên bản phải có dạng 1.0.0");
    if (!editing && !file) return setMessage("Chưa chọn file .exe nào.");
    if (!editing && rows.some((r) => r.version === version)) return setMessage(`Bản ${version} đã có, hãy bấm Sửa ở dòng đó.`);
    // Tên file do build-installer.ps1 đặt có sẵn số phiên bản: lệch nhau thường là chọn nhầm file.
    if (file && !file.name.includes(version) && !confirm(`File "${file.name}" không có số ${version} trong tên. Vẫn đăng?`)) return;
    setBusy(true);
    try {
      const payload = { ...form, version };
      if (file) {
        setMessage("Đang tính mã SHA-256...");
        payload.sha256 = await sha256Hex(file);
        payload.file_name = await uploadInstaller(file, version, (p) => setMessage(`Đang tải file lên... ${p}%`));
        payload.file_size_mb = Number((file.size / 1048576).toFixed(1));
      }
      const { error } = editing
        ? await supabase.from("releases").update(payload).eq("id", editing)
        : await supabase.from("releases").insert([payload]);
      if (error) throw error;
      reset();
      setMessage(`Đã lưu bản ${version}.`);
      load();
    } catch (e) {
      setMessage("Lỗi: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = (r) => {
    setEditing(r.id);
    setForm({ version: r.version, cad_versions: r.cad_versions, release_notes_vi: r.release_notes_vi, release_notes_en: r.release_notes_en, is_latest: r.is_latest });
    setFile(null);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const run = async (query) => {
    const { error } = await query;
    if (error) alert("Lỗi: " + error.message);
    load();
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <InstallLink />
      <div className="admin-form">
        <h3 style={{ marginTop: 0 }}>{editing ? `Sửa bản ${form.version}` : "Đăng bản cập nhật mới"}</h3>
        <div className="form-row"><label>{editing ? "Thay file cài đặt (.exe), để trống nếu chỉ sửa thông tin" : "File cài đặt (.exe)"}</label><input key={fileKey} type="file" accept=".exe" onChange={(e) => setFile(e.target.files[0] || null)} /></div>
        <div className="form-row"><label>Số phiên bản (vd 1.0.0)</label><input value={form.version} onChange={set("version")} disabled={Boolean(editing)} /></div>
        <div className="form-row"><label>Phiên bản AutoCAD hỗ trợ</label><input value={form.cad_versions} onChange={set("cad_versions")} /></div>
        <div className="form-row"><label>Nội dung thay đổi (Tiếng Việt)</label><textarea value={form.release_notes_vi} onChange={set("release_notes_vi")} /></div>
        <div className="form-row"><label>Nội dung thay đổi (English)</label><textarea value={form.release_notes_en} onChange={set("release_notes_en")} /></div>
        <div className="form-row checkbox"><label><input type="checkbox" checked={form.is_latest} onChange={(e) => setForm({ ...form, is_latest: e.target.checked })} />Đặt làm bản mới nhất (link cài và add-in sẽ dùng bản này)</label></div>
        <div className="form-actions">
          <button className="btn-primary" onClick={save} disabled={busy}>{busy ? "Đang xử lý..." : editing ? "Lưu thay đổi" : "Tải lên và đăng"}</button>
          {editing && <button className="btn-ghost" onClick={reset} disabled={busy}>Hủy</button>}
        </div>
        {message && <p style={{ fontSize: 14, color: message.startsWith("Lỗi") ? "#C0392B" : "#8A5A1C" }}>{message}</p>}
      </div>
      <MinVersion />
      <table className="admin-table">
        <thead><tr><th>Phiên bản</th><th>Dung lượng</th><th>Mới nhất</th><th>Ngày đăng</th><th title="Tổng / 7 ngày qua">Tải từ link</th><th title="Tổng / 7 ngày qua">Tự cập nhật</th><th title="Mở AutoCAD trong 30 ngày qua">Máy đang dùng</th><th></th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="acq-empty">Chưa có bản nào</td></tr>}
          {rows.map((r) => {
            const s = stats[r.version] || {};
            return (
              <tr key={r.id}>
                <td title={r.file_name}><b>{r.version}</b></td><td>{r.file_size_mb} MB</td><td>{r.is_latest ? "✓" : "—"}</td><td>{day(r.published_at)}</td>
                <td>{s.link_total || 0} / {s.link_7d || 0}</td><td>{s.upd_total || 0} / {s.upd_7d || 0}</td><td>{s.devices_30d || 0}</td>
                <td className="actions">
                  <button onClick={() => edit(r)}>Sửa</button>
                  {!r.is_latest && <button onClick={() => run(supabase.from("releases").update({ is_latest: true }).eq("id", r.id))}>Đặt làm mới nhất</button>}
                  <button className="danger" onClick={() => confirm(`Xóa bản ${r.version}? File trên R2 không tự xóa theo.`) && run(supabase.from("releases").delete().eq("id", r.id))}>Xóa</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
