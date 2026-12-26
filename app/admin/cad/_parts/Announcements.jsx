"use client";

// Dựa theo mục "Thông báo add-in" của app/admin/page.jsx, bỏ phần kênh Web / Store và nhóm Trial, Free, Pro.
import { useCallback, useEffect, useState } from "react";
import { supabaseCad } from "../../../../lib/supabaseCad";

const supabase = supabaseCad();

const ANN_AUDIENCES = [
  { key: "guest", label: "Chưa đăng nhập" },
  { key: "active", label: "Còn hạn" },
  { key: "expired", label: "Hết hạn hoặc bị khóa" },
];
const ANN_KINDS = { promo: "Khuyến mại", news: "Tin mới", warning: "Lưu ý" };
const ANN_KIND_COLORS = { promo: "#E67E22", news: "#2C6FB7", warning: "#C0392B" };

function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY_ANNOUNCEMENT = {
  kind: "news", title_vi: "", title_en: "", body_vi: "", body_en: "", link_url: "", button_vi: "", button_en: "",
  audience: ["all"], min_version: "", max_version: "", starts_at: "", ends_at: "", show_toast: true, priority: 0, is_active: true,
};

export default function AnnouncementsManager() {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_ANNOUNCEMENT);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
    setLoadError(error ? error.message : "");
    setRows(data || []);
    const { data: st } = await supabase.rpc("admin_announcement_stats");
    const map = {};
    (st || []).forEach((r) => { map[r.announcement_id] = r; });
    setStats(map);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const startNew = () => {
    setEditing("new");
    setForm({ ...EMPTY_ANNOUNCEMENT, starts_at: toLocalInput(new Date().toISOString()) });
    setSaveError("");
  };
  const startEdit = (r) => {
    setEditing(r.id);
    setForm({
      ...EMPTY_ANNOUNCEMENT,
      ...r,
      body_vi: r.body_vi || "",
      body_en: r.body_en || "",
      link_url: r.link_url || "",
      button_vi: r.button_vi || "",
      button_en: r.button_en || "",
      min_version: r.min_version || "",
      max_version: r.max_version || "",
      audience: r.audience && r.audience.length ? r.audience : ["all"],
      starts_at: toLocalInput(r.starts_at),
      ends_at: toLocalInput(r.ends_at),
    });
    setSaveError("");
  };
  const duplicate = (r) => {
    startEdit(r);
    setEditing("new");
    setForm((f) => ({ ...f, is_active: false, starts_at: toLocalInput(new Date().toISOString()) }));
  };
  const cancel = () => {
    setEditing(null);
    setForm(EMPTY_ANNOUNCEMENT);
    setSaveError("");
  };

  const save = async () => {
    if (!form.title_vi.trim() || !form.title_en.trim()) {
      setSaveError("Cần nhập tiêu đề cả VI và EN.");
      return;
    }
    const link = form.link_url.trim();
    if (link && !/^https:\/\//i.test(link)) {
      setSaveError("Link phải bắt đầu bằng https://");
      return;
    }
    if (!form.audience.length) {
      setSaveError("Chọn ít nhất 1 nhóm người nhận.");
      return;
    }
    if (form.ends_at && form.starts_at && new Date(form.ends_at) <= new Date(form.starts_at)) {
      setSaveError("Thời điểm kết thúc phải sau thời điểm bắt đầu.");
      return;
    }
    setSaving(true);
    setSaveError("");
    const payload = {
      kind: form.kind,
      title_vi: form.title_vi.trim(),
      title_en: form.title_en.trim(),
      body_vi: form.body_vi.trim(),
      body_en: form.body_en.trim(),
      link_url: link || null,
      button_vi: form.button_vi.trim() || null,
      button_en: form.button_en.trim() || null,
      audience: form.audience,
      min_version: form.min_version.trim() || null,
      max_version: form.max_version.trim() || null,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : new Date().toISOString(),
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      show_toast: form.show_toast,
      priority: Number(form.priority) || 0,
      is_active: form.is_active,
    };
    const { error } =
      editing === "new"
        ? await supabase.from("announcements").insert([payload])
        : await supabase.from("announcements").update(payload).eq("id", editing);
    setSaving(false);
    if (error) {
      setSaveError("Lưu thất bại: " + error.message);
      return;
    }
    cancel();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Xoá thông báo này? Thống kê của nó cũng bị xoá. Muốn tạm ẩn thì bỏ tick \"Bật\" thay vì xoá.")) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) alert("Lỗi: " + error.message);
    load();
  };

  const toggleActive = async (r) => {
    const { error } = await supabase.from("announcements").update({ is_active: !r.is_active }).eq("id", r.id);
    if (error) alert("Lỗi: " + error.message);
    load();
  };

  const liveState = (r) => {
    const now = new Date();
    if (!r.is_active) return "Tắt";
    if (new Date(r.starts_at) > now) return "Chờ tới ngày";
    if (r.ends_at && new Date(r.ends_at) <= now) return "Đã hết hạn";
    return "✓ Đang gửi";
  };

  const audienceText = (a) =>
    !a || a.includes("all") ? "Tất cả" : a.map((k) => ANN_AUDIENCES.find((x) => x.key === k)?.label || k).join(", ");

  if (loading) return <p>Đang tải...</p>;

  return (
    <div>
      <p style={{ fontSize: 12.5, color: "#6B6558", marginTop: -8, marginBottom: 18, maxWidth: 640 }}>
        Thông báo hiện trong AutoCAD ở các máy đã cài OneTools CAD: hộp nhỏ góc dưới bên phải một lần, và số đỏ trên nút
        ONETOOLS cho tới khi người dùng mở xem. Add-in lấy thông báo mỗi lần mở AutoCAD, nên sửa hoặc tắt ở đây có hiệu
        lực từ lần mở AutoCAD tiếp theo.
      </p>
      {loadError && <p style={{ color: "#C0392B", fontSize: 13 }}>{loadError}</p>}
      {editing ? (
        <AnnouncementForm form={form} setForm={setForm} onSave={save} onCancel={cancel} saving={saving} saveError={saveError} />
      ) : (
        <button className="btn-primary" onClick={startNew}>+ Thêm thông báo</button>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Loại</th><th>Tiêu đề (VI)</th><th>Gửi tới</th><th>Thời gian</th><th>Trạng thái</th>
            <th title="Số máy khác nhau">Đã thấy</th><th title="Số máy đã bấm nút">Bấm</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = stats[r.id] || {};
            const shown = Number(s.shown || 0);
            const clicked = Number(s.clicked || 0);
            return (
              <tr key={r.id}>
                <td><span style={{ color: ANN_KIND_COLORS[r.kind], fontWeight: 600 }}>{ANN_KINDS[r.kind] || r.kind}</span></td>
                <td className="wrap">{r.title_vi}</td>
                <td className="wrap">{audienceText(r.audience)}</td>
                <td style={{ fontSize: 13 }}>
                  {new Date(r.starts_at).toLocaleDateString("vi-VN")}
                  {" → "}
                  {r.ends_at ? new Date(r.ends_at).toLocaleDateString("vi-VN") : "không hạn"}
                </td>
                <td>{liveState(r)}</td>
                <td>{shown}</td>
                <td>{clicked}{shown > 0 && clicked > 0 ? ` (${Math.round((clicked * 100) / shown)}%)` : ""}</td>
                <td className="actions">
                  <button onClick={() => startEdit(r)}>Sửa</button>
                  <button onClick={() => duplicate(r)}>Nhân bản</button>
                  <button onClick={() => toggleActive(r)}>{r.is_active ? "Tắt" : "Bật"}</button>
                  <button className="danger" onClick={() => remove(r.id)}>Xoá</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AnnouncementForm({ form, setForm, onSave, onCancel, saving, saveError }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const [previewEn, setPreviewEn] = useState(false);
  const allAudience = form.audience.includes("all");
  const toggleAudience = (key) => {
    if (key === "all") {
      setForm({ ...form, audience: allAudience ? [] : ["all"] });
      return;
    }
    const cur = form.audience.filter((k) => k !== "all");
    setForm({ ...form, audience: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] });
  };
  const selectStyle = { width: "100%", padding: "9px 11px", border: "1px solid #D9D5CC", borderRadius: 4, fontSize: 15, background: "#fff" };
  const two = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 };

  return (
    <div className="admin-form" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: 28, alignItems: "start" }}>
      <div>
        <div style={two}>
          <div className="form-row">
            <label>Loại</label>
            <select style={selectStyle} value={form.kind} onChange={set("kind")}>
              <option value="promo">Khuyến mại (cam)</option>
              <option value="news">Tin mới (xanh)</option>
              <option value="warning">Lưu ý (đỏ)</option>
            </select>
          </div>
        </div>
        <div className="form-row"><label>Tiêu đề (VI)</label><input value={form.title_vi} onChange={set("title_vi")} placeholder="vd: Đã có bản 1.1.0" /></div>
        <div className="form-row"><label>Tiêu đề (EN)</label><input value={form.title_en} onChange={set("title_en")} placeholder="e.g. Version 1.1.0 is available" /></div>
        <div className="form-row"><label>Nội dung (VI) — không bắt buộc, hộp nhỏ hiện tối đa ~4 dòng</label><textarea value={form.body_vi} onChange={set("body_vi")} rows={3} /></div>
        <div className="form-row"><label>Nội dung (EN)</label><textarea value={form.body_en} onChange={set("body_en")} rows={3} /></div>
        <div className="form-row"><label>Link khi bấm nút — không bắt buộc (để trống = không có nút)</label><input value={form.link_url} onChange={set("link_url")} placeholder="https://..." /></div>
        <div style={two}>
          <div className="form-row"><label>Chữ trên nút (VI)</label><input value={form.button_vi} onChange={set("button_vi")} placeholder="Xem chi tiết" /></div>
          <div className="form-row"><label>Chữ trên nút (EN)</label><input value={form.button_en} onChange={set("button_en")} placeholder="Learn more" /></div>
        </div>
        <div className="form-row">
          <label>Gửi tới</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 18px", fontSize: 14.5 }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center", color: "#222", margin: 0 }}>
              <input type="checkbox" style={{ width: "auto" }} checked={allAudience} onChange={() => toggleAudience("all")} /> Tất cả
            </label>
            {ANN_AUDIENCES.map((a) => (
              <label key={a.key} style={{ display: "flex", gap: 6, alignItems: "center", color: allAudience ? "#AAA" : "#222", margin: 0 }}>
                <input type="checkbox" style={{ width: "auto" }} disabled={allAudience} checked={!allAudience && form.audience.includes(a.key)} onChange={() => toggleAudience(a.key)} /> {a.label}
              </label>
            ))}
          </div>
        </div>
        <div style={two}>
          <div className="form-row"><label>Bắt đầu gửi</label><input type="datetime-local" value={form.starts_at} onChange={set("starts_at")} /></div>
          <div className="form-row"><label>Kết thúc — để trống = không hạn</label><input type="datetime-local" value={form.ends_at} onChange={set("ends_at")} /></div>
        </div>
        <div style={two}>
          <div className="form-row"><label>Chỉ máy từ phiên bản — không bắt buộc</label><input value={form.min_version} onChange={set("min_version")} placeholder="vd: 1.0.0" /></div>
          <div className="form-row"><label>Đến phiên bản — không bắt buộc</label><input value={form.max_version} onChange={set("max_version")} placeholder="vd: 1.0.9" /></div>
        </div>
        <div style={two}>
          <div className="form-row"><label>Độ ưu tiên (số lớn hiện trước)</label><input type="number" value={form.priority} onChange={set("priority")} /></div>
          <div />
        </div>
        <div className="form-row checkbox">
          <label><input type="checkbox" checked={form.show_toast} onChange={(e) => setForm({ ...form, show_toast: e.target.checked })} /> Hiện hộp nhỏ góc dưới-phải màn hình (1 lần mỗi máy). Bỏ tick = chỉ chấm đỏ trên nút ONETOOLS.</label>
        </div>
        <div className="form-row checkbox">
          <label><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Bật</label>
        </div>
        <div className="form-actions">
          <button className="btn-primary" onClick={onSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
          <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
        </div>
        {saveError && <p style={{ color: "#C0392B", fontSize: 12.5, marginTop: 10 }}>{saveError}</p>}
      </div>

      <div style={{ position: "sticky", top: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: "#6B6558", fontWeight: 600 }}>XEM TRƯỚC TRONG AUTOCAD</span>
          <span style={{ fontSize: 13 }}>
            <button className="btn-ghost" style={{ padding: "3px 10px", fontSize: 12.5, fontWeight: previewEn ? 400 : 700 }} onClick={() => setPreviewEn(false)}>VI</button>{" "}
            <button className="btn-ghost" style={{ padding: "3px 10px", fontSize: 12.5, fontWeight: previewEn ? 700 : 400 }} onClick={() => setPreviewEn(true)}>EN</button>
          </span>
        </div>
        <AnnouncementToastPreview form={form} en={previewEn} />
      </div>
    </div>
  );
}

// Mô phỏng hộp nhỏ của add-in (NoticeToast trong Shared\License\NoticeWindow.cs)
function AnnouncementToastPreview({ form, en }) {
  const title = (en ? form.title_en : form.title_vi) || (en ? "Title" : "Tiêu đề");
  const body = en ? form.body_en : form.body_vi;
  return (
    <div style={{ width: 340, maxWidth: "100%", background: "#fff", border: "1px solid #B87333", boxShadow: "0 4px 16px rgba(0,0,0,0.18)", fontFamily: "Segoe UI, sans-serif", fontSize: 12, color: "#222", padding: "12px 14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <b style={{ overflowWrap: "anywhere" }}>{title}</b><span style={{ color: "#606060" }}>✕</span>
      </div>
      {body && <div style={{ whiteSpace: "pre-wrap", maxHeight: 90, overflow: "hidden", marginTop: 6 }}>{body}</div>}
      <button type="button" style={{ marginTop: 10, padding: "5px 26px", fontSize: 12, border: "1px solid #ADADAD", background: "#E1E1E1" }}>{en ? "View" : "Xem"}</button>
    </div>
  );
}
