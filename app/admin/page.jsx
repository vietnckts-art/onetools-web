"use client";

import { Fragment, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

// Tự động lấy đúng YouTube Video ID dù admin dán cả link đầy đủ hay chỉ ID —
// tránh lưu nhầm cả URL vào database gây lỗi nhúng video trên trang chủ.
function extractYoutubeId(input) {
  if (!input) return "";
  const raw = input.trim();
  if (!raw.includes("youtu") && !raw.includes("/") && !raw.includes("?")) {
    return raw;
  }
  const patterns = [
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = raw.match(re);
    if (match) return match[1];
  }
  return raw;
}

const EMPTY_VIDEO = {
  code: "",
  name_vi: "",
  name_en: "",
  desc_vi: "",
  desc_en: "",
  content_vi: "",
  content_en: "",
  youtube_id: "",
  sort_order: 0,
  is_published: true,
};

const EMPTY_PROMOTION = {
  title_vi: "",
  title_en: "",
  subtitle_vi: "",
  subtitle_en: "",
  discount_percent: "",
  valid_from: "",
  valid_to: "",
  is_active: true,
  paddle_discount_code: "",
};

const EMPTY_PROMO_CODE = {
  code: "",
  discount_percent: "",
  max_uses: "",
  assigned_email: "",
  valid_from: "",
  valid_to: "",
  is_active: true,
  note: "",
};

const EMPTY_PLAN = {
  name_vi: "",
  name_en: "",
  price: "",
  price_6m: "",
  price_usd: "",
  price_usd_6m: "",
  period_vi: "",
  period_en: "",
  seats_vi: "",
  seats_en: "",
  features_vi: "",
  features_en: "",
  is_contact: false,
  highlight: false,
  sort_order: 0,
  is_published: true,
};

export default function AdminPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [tab, setTab] = useState("releases");   // tab đầu tiên = Bản cập nhật

  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      if (!session) {
        router.push("/admin/login");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("id", session.user.id)
        .single();

      if (!profile?.is_admin) {
        setChecking(false);
        setAuthorized(false);
        return;
      }
      setAuthorized(true);
      setChecking(false);
    })();
  }, [router]);

  if (checking) return <CenterMsg text="Đang kiểm tra quyền truy cập..." />;
  if (!authorized)
    return (
      <CenterMsg text="Tài khoản này không có quyền admin. Liên hệ chủ hệ thống để được cấp quyền (bảng profiles.is_admin)." />
    );

  return (
    <div className="admin-root">
      <style>{adminStyles}</style>
      <header className="admin-header">
        <h1>OneTools Admin</h1>
        <button
          className="btn-ghost"
          onClick={async () => {
            await supabase.auth.signOut();
            router.push("/admin/login");
          }}
        >
          Đăng xuất
        </button>
      </header>
      {/* SỬA (2026-12-06): trên điện thoại thanh tab cuộn ngang — bấm tab nào thì kéo tab đó vào giữa. */}
      <nav
        className="admin-tabs"
        onClick={(e) => {
          if (e.target instanceof HTMLElement && e.target.tagName === "BUTTON") {
            e.target.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          }
        }}
      >
        <button className={tab === "releases" ? "active" : ""} onClick={() => setTab("releases")}>
          Bản cập nhật
        </button>
        <button className={tab === "acquisition" ? "active" : ""} onClick={() => setTab("acquisition")}>
          Nguồn khách
        </button>
        <button className={tab === "licenses" ? "active" : ""} onClick={() => setTab("licenses")}>
          Key còn hạn
        </button>
        <button className={tab === "videos" ? "active" : ""} onClick={() => setTab("videos")}>
          Video hướng dẫn
        </button>
        <button className={tab === "announcements" ? "active" : ""} onClick={() => setTab("announcements")}>
          Thông báo add-in
        </button>
        <button className={tab === "promo_codes" ? "active" : ""} onClick={() => setTab("promo_codes")}>
          Mã khuyến mãi
        </button>
        <button className={tab === "promotions" ? "active" : ""} onClick={() => setTab("promotions")}>
          Khuyến mại
        </button>
        <button className={tab === "pricing" ? "active" : ""} onClick={() => setTab("pricing")}>
          Gói giá
        </button>
        <button className={tab === "feedback" ? "active" : ""} onClick={() => setTab("feedback")}>
          Phản hồi
        </button>
      </nav>
      <main className="admin-main">
        {tab === "videos" && <VideosManager />}
        {tab === "pricing" && <PricingManager />}
        {tab === "promotions" && <PromotionsManager />}
        {tab === "promo_codes" && <PromoCodesManager />}
        {tab === "announcements" && <AnnouncementsManager />}
        {tab === "releases" && <ReleasesManager />}
        {tab === "feedback" && <FeedbackManager />}
        {tab === "acquisition" && <AcquisitionManager />}
        {tab === "licenses" && <LicensesManager />}
      </main>
    </div>
  );
}

function CenterMsg({ text }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F4F2EE", color: "#222", fontFamily: "sans-serif", padding: 24, textAlign: "center" }}>
      {text}
    </div>
  );
}

// =====================================================================
// QUẢN LÝ VIDEO
// =====================================================================
function VideosManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | 'new' | row object
  const [form, setForm] = useState(EMPTY_VIDEO);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("tool_videos").select("*").order("sort_order");
    setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const startEdit = (row) => {
    setEditing(row.id);
    setForm(row);
  };
  const startNew = () => {
    setEditing("new");
    setForm(EMPTY_VIDEO);
  };
  const cancel = () => {
    setEditing(null);
    setForm(EMPTY_VIDEO);
  };

  const save = async () => {
    setSaving(true);
    const payload = { ...form, sort_order: Number(form.sort_order), youtube_id: extractYoutubeId(form.youtube_id) };
    if (editing === "new") {
      await supabase.from("tool_videos").insert([payload]);
    } else {
      await supabase.from("tool_videos").update(payload).eq("id", editing);
    }
    setSaving(false);
    cancel();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Xoá video này? Không thể hoàn tác.")) return;
    await supabase.from("tool_videos").delete().eq("id", id);
    load();
  };

  if (loading) return <p>Đang tải...</p>;

  return (
    <div>
      {editing ? (
        <VideoForm form={form} setForm={setForm} onSave={save} onCancel={cancel} saving={saving} />
      ) : (
        <button className="btn-primary" onClick={startNew}>+ Thêm video mới</button>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Mã</th><th>Tên (VI)</th><th>YouTube ID</th><th>Thứ tự</th><th>Đăng</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.code}</td>
              <td>{r.name_vi}</td>
              <td className="mono">{r.youtube_id}</td>
              <td>{r.sort_order}</td>
              <td>{r.is_published ? "✓" : "—"}</td>
              <td className="actions">
                <button onClick={() => startEdit(r)}>Sửa</button>
                <button className="danger" onClick={() => remove(r.id)}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VideoForm({ form, setForm, onSave, onCancel, saving }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="admin-form">
      <div className="form-row">
        <label>Mã hiển thị (vd 01)</label>
        <input value={form.code} onChange={set("code")} />
      </div>
      <div className="form-row">
        <label>Tên tool (Tiếng Việt)</label>
        <input value={form.name_vi} onChange={set("name_vi")} />
      </div>
      <div className="form-row">
        <label>Tên tool (English)</label>
        <input value={form.name_en} onChange={set("name_en")} />
      </div>
      <div className="form-row">
        <label>Mô tả (Tiếng Việt)</label>
        <textarea value={form.desc_vi} onChange={set("desc_vi")} />
      </div>
      <div className="form-row">
        <label>Mô tả (English)</label>
        <textarea value={form.desc_en} onChange={set("desc_en")} />
      </div>
      {/* MỚI (2026-12-06, SEO): nội dung chi tiết hiện trong phần "Xem chi tiết" của công cụ trên trang /videos.
          Cần chạy sql/schema_tool_content.sql trước (thêm cột content_vi / content_en). */}
      <div className="form-row">
        <label>Nội dung chi tiết trên trang Video (Tiếng Việt) — mỗi đoạn cách 1 dòng trống, dòng bắt đầu "• " là gạch đầu dòng</label>
        <textarea rows={8} value={form.content_vi || ""} onChange={set("content_vi")} />
      </div>
      <div className="form-row">
        <label>Nội dung chi tiết trên trang Video (English)</label>
        <textarea rows={8} value={form.content_en || ""} onChange={set("content_en")} />
      </div>
      <div className="form-row">
        <label>YouTube Video ID (chỉ phần ID, không phải cả link)</label>
        <input value={form.youtube_id} onChange={set("youtube_id")} placeholder="vd: dQw4w9WgXcQ" />
      </div>
      <div className="form-row">
        <label>Thứ tự hiển thị (số nhỏ hiện trước)</label>
        <input type="number" value={form.sort_order} onChange={set("sort_order")} />
      </div>
      <div className="form-row checkbox">
        <label>
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
          />
          Đăng công khai (bỏ tick để ẩn tạm, không hiện trên web)
        </label>
      </div>
      <div className="form-actions">
        <button className="btn-primary" onClick={onSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
        <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}

// =====================================================================
// QUẢN LÝ GÓI GIÁ
// =====================================================================
function PricingManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PLAN);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("pricing_plans").select("*").order("sort_order");
    setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const toFormShape = (row) => ({
    ...row,
    features_vi: (row.features_vi || []).join("\n"),
    features_en: (row.features_en || []).join("\n"),
  });

  const startEdit = (row) => {
    setEditing(row.id);
    setForm(toFormShape(row));
  };
  const startNew = () => {
    setEditing("new");
    setForm(EMPTY_PLAN);
  };
  const cancel = () => {
    setEditing(null);
    setForm(EMPTY_PLAN);
  };

  const [saveError, setSaveError] = useState("");

  const save = async () => {
    setSaving(true);
    setSaveError("");
    const payload = {
      ...form,
      sort_order: Number(form.sort_order),
      features_vi: form.features_vi.split("\n").map((s) => s.trim()).filter(Boolean),
      features_en: form.features_en.split("\n").map((s) => s.trim()).filter(Boolean),
    };
    const { error } =
      editing === "new"
        ? await supabase.from("pricing_plans").insert([payload])
        : await supabase.from("pricing_plans").update(payload).eq("id", editing);

    setSaving(false);
    if (error) {
      setSaveError(
        "Lưu thất bại: " +
          error.message +
          (error.message.includes("price_usd")
            ? " — có thể chưa chạy sql/schema_price_usd.sql trong Supabase."
            : "")
      );
      return;
    }
    cancel();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Xoá gói giá này? Không thể hoàn tác.")) return;
    await supabase.from("pricing_plans").delete().eq("id", id);
    load();
  };

  if (loading) return <p>Đang tải...</p>;

  return (
    <div>
      {editing ? (
        <PlanForm form={form} setForm={setForm} onSave={save} onCancel={cancel} saving={saving} saveError={saveError} />
      ) : (
        <button className="btn-primary" onClick={startNew}>+ Thêm gói mới</button>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Tên (VI)</th><th>Giá VNĐ 12T</th><th>Giá VNĐ 6T</th><th>Giá USD</th><th>Nổi bật</th><th>Thứ tự</th><th>Đăng</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.name_vi}</td>
              <td>{r.price}</td>
              <td>{r.price_6m || "—"}</td>
              <td>{r.price_usd || "—"}</td>
              <td>{r.highlight ? "✓" : "—"}</td>
              <td>{r.sort_order}</td>
              <td>{r.is_published ? "✓" : "—"}</td>
              <td className="actions">
                <button onClick={() => startEdit(r)}>Sửa</button>
                <button className="danger" onClick={() => remove(r.id)}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlanForm({ form, setForm, onSave, onCancel, saving, saveError }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="admin-form">
      <div className="form-row"><label>Tên gói (VI)</label><input value={form.name_vi} onChange={set("name_vi")} /></div>
      <div className="form-row"><label>Tên gói (EN)</label><input value={form.name_en} onChange={set("name_en")} /></div>
      <div className="form-row"><label>Giá VNĐ 12 tháng (để "Liên hệ" nếu không niêm yết giá) — trang chủ tự quy ra giá/tháng</label><input value={form.price} onChange={set("price")} /></div>
      <div className="form-row"><label>Giá VNĐ 6 tháng (để trống = không bán gói 6 tháng, vd Team)</label><input value={form.price_6m || ""} onChange={set("price_6m")} placeholder="vd: 480.000" /></div>
      <div className="form-row"><label>Giá USD (hiển thị khi web ở chế độ Tiếng Anh, vd 39 — không cần gõ dấu $)</label><input value={form.price_usd} onChange={set("price_usd")} placeholder="vd: 39" /></div>
      <div className="form-row"><label>Giá USD 6 tháng (chỉ hiện khi gói có Paddle Price 6 tháng — cột paddle_price_id_6m, gán bằng SQL)</label><input value={form.price_usd_6m || ""} onChange={set("price_usd_6m")} placeholder="vd: 24" /></div>
      <div className="form-row"><label>Chu kỳ (VI) — chỉ dùng cho gói không có giá, vd Trial "/ 15 ngày"; gói có giá tự hiện "/ tháng"</label><input value={form.period_vi} onChange={set("period_vi")} /></div>
      <div className="form-row"><label>Chu kỳ (EN, vd "/ year")</label><input value={form.period_en} onChange={set("period_en")} /></div>
      <div className="form-row"><label>Số máy trạm (VI)</label><input value={form.seats_vi} onChange={set("seats_vi")} /></div>
      <div className="form-row"><label>Số máy trạm (EN)</label><input value={form.seats_en} onChange={set("seats_en")} /></div>
      <div className="form-row"><label>Tính năng (VI) — mỗi dòng 1 mục</label><textarea rows={4} value={form.features_vi} onChange={set("features_vi")} /></div>
      <div className="form-row"><label>Tính năng (EN) — mỗi dòng 1 mục</label><textarea rows={4} value={form.features_en} onChange={set("features_en")} /></div>
      <div className="form-row"><label>Thứ tự hiển thị</label><input type="number" value={form.sort_order} onChange={set("sort_order")} /></div>
      <div className="form-row checkbox">
        <label><input type="checkbox" checked={form.is_contact} onChange={(e) => setForm({ ...form, is_contact: e.target.checked })} /> Gói "Liên hệ" (nút sẽ hiện "Liên hệ tư vấn" thay vì "Đăng ký ngay")</label>
      </div>
      <div className="form-row checkbox">
        <label><input type="checkbox" checked={form.highlight} onChange={(e) => setForm({ ...form, highlight: e.target.checked })} /> Gói nổi bật (viền đồng, nền sáng hơn)</label>
      </div>
      <div className="form-row checkbox">
        <label><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} /> Đăng công khai</label>
      </div>
      <div className="form-actions">
        <button className="btn-primary" onClick={onSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
        <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
      </div>
      {saveError && <p style={{ color: "#C0392B", fontSize: 12.5, marginTop: 10 }}>{saveError}</p>}
    </div>
  );
}

// =====================================================================
// QUẢN LÝ KHUYẾN MẠI (banner hiển thị ở cột PayOS trong /checkout, trừ giá thật qua
// payos-create-payment — xem sql/schema_promotions.sql. CHỈ áp dụng kênh PayOS, không áp dụng Paddle.)
// =====================================================================
function PromotionsManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PROMOTION);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("promotions").select("*").order("created_at", { ascending: false });
    setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const toFormShape = (row) => ({
    ...row,
    subtitle_vi: row.subtitle_vi || "",
    subtitle_en: row.subtitle_en || "",
    paddle_discount_code: row.paddle_discount_code || "",
    valid_from: (row.valid_from || "").slice(0, 10),
    valid_to: (row.valid_to || "").slice(0, 10),
  });

  const startEdit = (row) => {
    setEditing(row.id);
    setForm(toFormShape(row));
    setSaveError("");
  };
  const startNew = () => {
    setEditing("new");
    setForm(EMPTY_PROMOTION);
    setSaveError("");
  };
  const cancel = () => {
    setEditing(null);
    setForm(EMPTY_PROMOTION);
    setSaveError("");
  };

  const save = async () => {
    if (!form.title_vi.trim() || !form.title_en.trim()) {
      setSaveError("Cần nhập nội dung banner (cả VI và EN).");
      return;
    }
    if (!form.discount_percent || Number(form.discount_percent) <= 0 || Number(form.discount_percent) > 100) {
      setSaveError("% giảm giá phải từ 1 đến 100.");
      return;
    }
    if (!form.valid_from || !form.valid_to) {
      setSaveError("Cần chọn đủ ngày bắt đầu và ngày kết thúc.");
      return;
    }
    setSaving(true);
    setSaveError("");
    const payload = {
      title_vi: form.title_vi,
      title_en: form.title_en,
      subtitle_vi: form.subtitle_vi?.trim() || null,
      subtitle_en: form.subtitle_en?.trim() || null,
      discount_percent: Number(form.discount_percent),
      // Lưu trọn ngày bắt đầu (00:00) tới hết ngày kết thúc (23:59:59) — khách thanh toán trong suốt
      // ngày cuối cùng vẫn được tính là còn hiệu lực.
      valid_from: `${form.valid_from}T00:00:00`,
      valid_to: `${form.valid_to}T23:59:59`,
      is_active: form.is_active,
      // Mã Discount đã tạo sẵn trên Paddle (Catalog → Discounts, có bật "Checkout discount code").
      // Có mã thì web tự gắn vào Paddle Checkout trong thời gian đợt này chạy; để trống = Paddle không giảm.
      paddle_discount_code: form.paddle_discount_code?.trim() || null,
    };
    const { error } =
      editing === "new"
        ? await supabase.from("promotions").insert([payload])
        : await supabase.from("promotions").update(payload).eq("id", editing);

    setSaving(false);
    if (error) {
      setSaveError(
        "Lưu thất bại: " + error.message +
          (error.message.includes("paddle_discount_code")
            ? " — có thể chưa chạy sql/schema_promo_paddle.sql trong Supabase."
            : error.message.includes("subtitle")
            ? " — có thể chưa chạy sql/schema_promo_v2.sql trong Supabase."
            : error.message.includes("promotions")
            ? " — có thể chưa chạy sql/schema_promotions.sql trong Supabase."
            : "")
      );
      return;
    }
    cancel();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Xoá đợt khuyến mại này? Không thể hoàn tác.")) return;
    await supabase.from("promotions").delete().eq("id", id);
    load();
  };

  const isCurrentlyLive = (r) => {
    const now = new Date();
    return r.is_active && new Date(r.valid_from) <= now && now <= new Date(r.valid_to);
  };

  if (loading) return <p>Đang tải...</p>;

  return (
    <div>
      <p style={{ fontSize: 12.5, color: "#6B6558", marginTop: -8, marginBottom: 18, maxWidth: 560 }}>
        Hiển thị banner ở `/checkout` và trang chủ. PayOS (trong nước): tự trừ đúng % này vào giá VNĐ thật
        khi tạo đơn. Paddle (quốc tế): chỉ giảm khi nhập "Mã giảm giá Paddle" — web tự gắn mã đó vào Paddle
        Checkout, khách không phải nhập.
      </p>
      {editing ? (
        <PromotionForm form={form} setForm={setForm} onSave={save} onCancel={cancel} saving={saving} saveError={saveError} />
      ) : (
        <button className="btn-primary" onClick={startNew}>+ Thêm đợt khuyến mại</button>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Nội dung (VI)</th><th>Giảm</th><th>Mã Paddle</th><th>Từ ngày</th><th>Đến ngày</th><th>Bật</th><th>Đang chạy</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="wrap">{r.title_vi}</td>
              <td>{r.discount_percent}%</td>
              <td className="mono">{r.paddle_discount_code || "— (Paddle không giảm)"}</td>
              <td>{new Date(r.valid_from).toLocaleDateString("vi-VN")}</td>
              <td>{new Date(r.valid_to).toLocaleDateString("vi-VN")}</td>
              <td>{r.is_active ? "✓" : "—"}</td>
              <td>{isCurrentlyLive(r) ? "✓ Đang hiện trên web" : "—"}</td>
              <td className="actions">
                <button onClick={() => startEdit(r)}>Sửa</button>
                <button className="danger" onClick={() => remove(r.id)}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PromotionForm({ form, setForm, onSave, onCancel, saving, saveError }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="admin-form">
      <div className="form-row"><label>Nội dung banner (VI) — dòng trên, chữ trắng</label><input value={form.title_vi} onChange={set("title_vi")} placeholder="vd: Khuyến mại mừng ra mắt" /></div>
      <div className="form-row"><label>Nội dung banner (EN) — dòng trên, chữ trắng</label><input value={form.title_en} onChange={set("title_en")} placeholder="e.g. Launch promotion" /></div>
      <div className="form-row"><label>Dòng phụ (VI) — không bắt buộc, chữ nhỏ màu vàng, vd thời gian áp dụng</label><input value={form.subtitle_vi} onChange={set("subtitle_vi")} placeholder="vd: (từ ngày 26/10/2026 đến 01/12/2026)" /></div>
      <div className="form-row"><label>Dòng phụ (EN) — không bắt buộc, chữ nhỏ màu vàng</label><input value={form.subtitle_en} onChange={set("subtitle_en")} placeholder="e.g. (from Oct 26 to Dec 1, 2026)" /></div>
      <div className="form-row"><label>% giảm giá</label><input type="number" min="1" max="100" value={form.discount_percent} onChange={set("discount_percent")} /></div>
      <div className="form-row">
        <label>Mã giảm giá Paddle — không bắt buộc. Nhập đúng "Checkout discount code" đã tạo trên Paddle (Catalog → Discounts), cùng % ở trên và hạn dùng trên Paddle không sớm hơn "Đến ngày". Để trống = khách Paddle trả giá gốc.</label>
        <input value={form.paddle_discount_code} onChange={set("paddle_discount_code")} placeholder="vd: ONETOOLS30" />
      </div>
      <div className="form-row"><label>Từ ngày</label><input type="date" value={form.valid_from} onChange={set("valid_from")} /></div>
      <div className="form-row"><label>Đến ngày</label><input type="date" value={form.valid_to} onChange={set("valid_to")} /></div>
      <div className="form-row checkbox">
        <label><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Bật (bỏ tick để tắt ngay mà không cần xoá/sửa ngày)</label>
      </div>
      <div className="form-actions">
        <button className="btn-primary" onClick={onSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
        <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
      </div>
      {saveError && <p style={{ color: "#C0392B", fontSize: 12.5, marginTop: 10 }}>{saveError}</p>}
    </div>
  );
}

// =====================================================================
// QUẢN LÝ MÃ KHUYẾN MÃI (tặng riêng cá nhân — khách nhập ở bước thanh toán, xem
// supabase/functions/validate-promo-code + sql/schema_promo_v2.sql). ĐỘC LẬP với tab "Khuyến mại" ở
// trên — mã ở đây, nếu khách áp thành công, THAY THẾ hoàn toàn % khuyến mại tự động, không cộng dồn.
// Bảng promo_codes CỐ Ý không cho web đọc trực tiếp (không có policy select công khai) nên component
// này chỉ hoạt động khi đăng nhập admin (is_admin() true, policy "for all" đã cho phép admin đọc/ghi).
// =====================================================================
function PromoCodesManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PROMO_CODE);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("promo_codes").select("*").order("created_at", { ascending: false });
    setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const toFormShape = (row) => ({
    ...row,
    max_uses: row.max_uses == null ? "" : String(row.max_uses),
    assigned_email: row.assigned_email || "",
    valid_from: (row.valid_from || "").slice(0, 10),
    valid_to: (row.valid_to || "").slice(0, 10),
    note: row.note || "",
  });

  const startEdit = (row) => {
    setEditing(row.id);
    setForm(toFormShape(row));
    setSaveError("");
  };
  const startNew = () => {
    setEditing("new");
    setForm(EMPTY_PROMO_CODE);
    setSaveError("");
  };
  const cancel = () => {
    setEditing(null);
    setForm(EMPTY_PROMO_CODE);
    setSaveError("");
  };

  const save = async () => {
    if (!form.code.trim()) {
      setSaveError("Cần nhập mã.");
      return;
    }
    if (!form.discount_percent || Number(form.discount_percent) <= 0 || Number(form.discount_percent) > 100) {
      setSaveError("% giảm giá phải từ 1 đến 100.");
      return;
    }
    setSaving(true);
    setSaveError("");
    const payload = {
      code: form.code.trim().toUpperCase(),
      discount_percent: Number(form.discount_percent),
      max_uses: form.max_uses.trim() ? Number(form.max_uses) : null,
      assigned_email: form.assigned_email.trim() || null,
      // Để trống ngày = không giới hạn (null) — khác với tab "Khuyến mại" tự động (bắt buộc chọn đủ
      // ngày), vì mã tặng riêng thường không cần giới hạn thời gian.
      valid_from: form.valid_from ? `${form.valid_from}T00:00:00` : null,
      valid_to: form.valid_to ? `${form.valid_to}T23:59:59` : null,
      is_active: form.is_active,
      note: form.note.trim() || null,
    };
    const { error } =
      editing === "new"
        ? await supabase.from("promo_codes").insert([payload])
        : await supabase.from("promo_codes").update(payload).eq("id", editing);

    setSaving(false);
    if (error) {
      setSaveError(
        "Lưu thất bại: " + error.message +
          (error.message.includes("promo_codes") ? " — có thể chưa chạy sql/schema_promo_v2.sql trong Supabase." : "") +
          (error.message.includes("duplicate") || error.message.includes("unique") ? " — mã này đã tồn tại, hãy dùng mã khác." : "")
      );
      return;
    }
    cancel();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Xoá mã khuyến mãi này? Không thể hoàn tác.")) return;
    await supabase.from("promo_codes").delete().eq("id", id);
    load();
  };

  if (loading) return <p>Đang tải...</p>;

  return (
    <div>
      <p style={{ fontSize: 12.5, color: "#6B6558", marginTop: -8, marginBottom: 18, maxWidth: 620 }}>
        Mã tặng riêng cho cá nhân — khách nhập ở ô "Mã khuyến mãi" trong bước thanh toán. Nếu áp thành
        công, mã này THAY THẾ hoàn toàn % của đợt khuyến mại tự động (tab "Khuyến mại"), không cộng dồn.
        Giá thật chỉ bị trừ ở kênh PayOS — Paddle chỉ hiển thị tham khảo, giống tab "Khuyến mại".
      </p>
      {editing ? (
        <PromoCodeForm form={form} setForm={setForm} onSave={save} onCancel={cancel} saving={saving} saveError={saveError} />
      ) : (
        <button className="btn-primary" onClick={startNew}>+ Thêm mã mới</button>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Mã</th><th>Giảm</th><th>Đã dùng / Tối đa</th><th>Riêng cho email</th><th>Hiệu lực</th><th>Bật</th><th>Ghi chú</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{r.code}</td>
              <td>{r.discount_percent}%</td>
              <td>{r.used_count}{r.max_uses != null ? ` / ${r.max_uses}` : " / —"}</td>
              <td>{r.assigned_email || "—"}</td>
              <td>
                {r.valid_from ? new Date(r.valid_from).toLocaleDateString("vi-VN") : "…"}
                {" → "}
                {r.valid_to ? new Date(r.valid_to).toLocaleDateString("vi-VN") : "…"}
              </td>
              <td>{r.is_active ? "✓" : "—"}</td>
              <td className="wrap">{r.note || "—"}</td>
              <td className="actions">
                <button onClick={() => startEdit(r)}>Sửa</button>
                <button className="danger" onClick={() => remove(r.id)}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PromoCodeForm({ form, setForm, onSave, onCancel, saving, saveError }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="admin-form">
      <div className="form-row"><label>Mã (không phân biệt hoa/thường, tự chuyển IN HOA khi lưu)</label><input value={form.code} onChange={set("code")} placeholder="vd: TANG_TUAN_30" /></div>
      <div className="form-row"><label>% giảm giá</label><input type="number" min="1" max="100" value={form.discount_percent} onChange={set("discount_percent")} /></div>
      <div className="form-row"><label>Giới hạn số lần dùng (để trống = không giới hạn)</label><input type="number" min="1" value={form.max_uses} onChange={set("max_uses")} placeholder="vd: 1" /></div>
      <div className="form-row"><label>Chỉ cho đúng email này dùng (để trống = ai cũng dùng được)</label><input value={form.assigned_email} onChange={set("assigned_email")} placeholder="vd: khach@gmail.com" /></div>
      <div className="form-row"><label>Có hiệu lực từ ngày (để trống = không giới hạn)</label><input type="date" value={form.valid_from} onChange={set("valid_from")} /></div>
      <div className="form-row"><label>Đến ngày (để trống = không giới hạn)</label><input type="date" value={form.valid_to} onChange={set("valid_to")} /></div>
      <div className="form-row"><label>Ghi chú nội bộ (chỉ admin thấy, không hiện cho khách)</label><input value={form.note} onChange={set("note")} placeholder="vd: Tặng anh Tuấn - KOL" /></div>
      <div className="form-row checkbox">
        <label><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Bật (bỏ tick để tắt ngay mà không cần xoá)</label>
      </div>
      <div className="form-actions">
        <button className="btn-primary" onClick={onSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
        <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
      </div>
      {saveError && <p style={{ color: "#C0392B", fontSize: 12.5, marginTop: 10 }}>{saveError}</p>}
    </div>
  );
}

// =====================================================================
// MỚI (2026-11-23): NGUỒN KHÁCH - lượt tải web + lượt đăng ký Trial theo nguồn quảng cáo / quốc gia.
// Đọc thẳng 2 bảng download_events + signup_events (RLS: chỉ admin đọc được) rồi gộp số ở trình duyệt.
// Cần chạy sql/schema_attribution.sql trước.
// =====================================================================
const UNKNOWN = "(chưa rõ)";

// ĐỔI (2026-11-23): bỏ emoji cờ (Windows không vẽ được, hiện thành "VN VN") -> "VN · Việt Nam".
let _regionNames = null;
function countryLabel(code) {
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

function countBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r) || UNKNOWN;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

// ĐỔI (2026-11-23, user: "rối quá"): bảng dạng thẻ có tiêu đề nền xám, dòng xen kẽ màu, thanh % trực quan;
// ô tổng số dạng thẻ lớn; tuỳ chọn ẩn lượt "(chưa rõ)" (lượt tải trước khi có theo dõi nguồn).
function CountTable({ title, rows, isCountry, note, unit = "lượt" }) {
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

// MỚI (2026-12-05): đăng ký trong Revit không có quốc gia theo IP, chỉ có vùng Windows (os_region).
// Máy Windows tiếng Anh thường để vùng mặc định "US" dù người dùng ở nơi khác -> nếu vùng Windows
// không khớp múi giờ thì ĐOÁN quốc gia theo múi giờ (hiển thị kèm dấu "?").
// Mỗi múi giờ Windows: danh sách các nước hợp lý; nước đầu tiên là nước đoán khi vùng Windows không khớp.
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
function signupCountryInfo(r) {
  if (r.country) return { code: r.country.toUpperCase(), guessed: false };      // đăng ký web: theo IP
  const region = r.os_region ? r.os_region.toUpperCase() : null;
  const plausible = TZ_COUNTRIES[r.time_zone || ""];
  if (!plausible) return { code: region, guessed: false };                      // múi giờ lạ: giữ vùng Windows
  if (region && plausible.includes(region)) return { code: region, guessed: false };
  return { code: plausible[0], guessed: true, region };                         // vùng Windows không khớp múi giờ
}

// Supabase trả tối đa 1000 dòng mỗi lần đọc -> đọc theo trang cho tới hết, để số "Tất cả" không bị thiếu khi dữ liệu lớn dần.
async function fetchAllRows(makeQuery) {
  const size = 1000;
  const all = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await makeQuery().range(from, from + size - 1);
    if (error) return { data: all, error };
    all.push(...(data || []));
    if (!data || data.length < size) return { data: all, error: null };
  }
}

const ACQ_RANGES = [[0, "Tất cả"], [7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"]]; // 0 = toàn thời gian

function AcquisitionManager() {
  const [days, setDays] = useState(0);
  const [downloads, setDownloads] = useState([]);
  const [signups, setSignups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hideUnknown, setHideUnknown] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const since = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() : null;
    const inRange = (query) => (since ? query.gte("created_at", since) : query).order("created_at", { ascending: false });
    const [dl, su] = await Promise.all([
      fetchAllRows(() =>
        inRange(
          supabase
            .from("download_events")
            .select("created_at, version, source, utm_source, utm_campaign, country, referrer")
            .neq("source", "update"), // lượt add-in tự cập nhật không phải khách mới (2026-12-02)
        ),
      ),
      fetchAllRows(() =>
        inRange(
          supabase
            .from("signup_events")
            .select("created_at, email, via, country, os_region, os_language, time_zone, utm_source, utm_campaign, channel"),
        ),
      ),
    ]);
    if (dl.error || su.error) {
      setError(
        "Chưa đọc được dữ liệu: " + (dl.error || su.error).message + " (Đã chạy sql/schema_attribution.sql chưa?)",
      );
    }
    setDownloads(dl.data || []);
    setSignups(su.data || []);
    setLoading(false);
  }, [days]);

  useEffect(() => { load(); }, [load]);

  // Quốc gia khi đăng ký: ưu tiên quốc gia theo IP (đăng ký trên web), nếu không có thì vùng Windows (đăng ký trong Revit).
  const signupCountry = (r) => signupCountryInfo(r).code;
  const signupSource = (r) => r.utm_source || (r.via === "addin" ? "trong Revit (không rõ quảng cáo)" : null);
  const sourceLabel = (r) => (r.utm_source ? r.utm_source + (r.utm_campaign ? " · " + r.utm_campaign : "") : null);

  // Lượt tải chưa có theo dõi (trước 23/11/2026): không có cả nguồn lẫn quốc gia.
  const untracked = downloads.filter((r) => !r.utm_source && !r.country).length;
  const dlRows = hideUnknown ? downloads.filter((r) => r.utm_source || r.country) : downloads;
  const strip = (rows) => (hideUnknown ? rows.filter(([k]) => k !== UNKNOWN) : rows);
  const tracked = downloads.length - untracked;
  const rate = tracked ? Math.round((signups.length * 1000) / tracked) / 10 : null;

  return (
    <div className="acq">
      <div className="acq-toolbar">
        <span className="acq-muted">Khoảng thời gian</span>
        <div className="acq-seg">
          {ACQ_RANGES.map(([d, label]) => (
            <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)}>
              {label}
            </button>
          ))}
        </div>
        <button className="acq-btn" onClick={load}>↻ Tải lại</button>
        <label className="acq-check">
          <input type="checkbox" checked={hideUnknown} onChange={(e) => setHideUnknown(e.target.checked)} />
          Ẩn lượt chưa rõ nguồn
        </label>
      </div>

      {error && <p className="acq-error">{error}</p>}

      {loading ? (
        <p className="acq-muted">Đang tải...</p>
      ) : (
        <>
          <div className="acq-kpis">
            <div className="acq-kpi">
              <div className="acq-kpi-label">Lượt bấm Tải về</div>
              <div className="acq-kpi-value">{downloads.length}</div>
              <div className="acq-kpi-sub">{tracked} có nguồn · {untracked} chưa rõ</div>
            </div>
            <div className="acq-kpi">
              <div className="acq-kpi-label">Đăng ký Trial</div>
              <div className="acq-kpi-value">{signups.length}</div>
              <div className="acq-kpi-sub">{days ? `${days} ngày qua` : "toàn thời gian"}</div>
            </div>
            <div className="acq-kpi">
              <div className="acq-kpi-label">Đăng ký / lượt tải có nguồn</div>
              <div className="acq-kpi-value">{rate === null ? "—" : rate + "%"}</div>
              <div className="acq-kpi-sub">tỉ lệ chuyển đổi ước tính</div>
            </div>
          </div>

          <div className="acq-section">Lượt tải về</div>
          <div className="acq-grid">
            <CountTable title="Theo nguồn" rows={strip(countBy(dlRows, sourceLabel))} />
            <CountTable title="Theo quốc gia" rows={strip(countBy(dlRows, (r) => r.country))} isCountry />
          </div>

          <div className="acq-section">Đăng ký Trial</div>
          <div className="acq-grid">
            <CountTable title="Theo nguồn" rows={countBy(signups, signupSource)} />
            <CountTable
              title="Theo quốc gia"
              rows={countBy(signups, signupCountry)}
              isCountry
              note="Đăng ký trên web: theo IP · Đăng ký trong Revit: theo vùng Windows; nếu vùng Windows không khớp múi giờ (vd máy ở VN để vùng US) thì đoán theo múi giờ - dòng đó có dấu ? trong danh sách bên dưới."
            />
          </div>

          <div className="acq-section">Đăng ký gần đây</div>
          <div className="acq-card">
            <table className="acq-table acq-list">
              <thead>
                <tr>
                  <th>Thời gian</th><th>Email</th><th>Nơi đăng ký</th><th>Quốc gia</th>
                  <th>Ngôn ngữ / múi giờ</th><th>Nguồn</th>
                </tr>
              </thead>
              <tbody>
                {signups.length === 0 && (
                  <tr><td className="acq-empty" colSpan={6}>Chưa có lượt đăng ký</td></tr>
                )}
                {signups.slice(0, 50).map((r, i) => (
                  <tr key={i}>
                    <td className="acq-nowrap">{new Date(r.created_at).toLocaleString("vi-VN")}</td>
                    <td className="acq-mono">{r.email}</td>
                    <td>
                      <span className={"acq-tag " + (r.via === "web" ? "web" : "addin")}>
                        {r.via === "web" ? "Web" : r.via === "addin" ? "Revit" + (r.channel === "store" ? " · Store" : "") : r.via || "—"}
                      </span>
                    </td>
                    <td>
                      {(() => {
                        const ci = signupCountryInfo(r);
                        if (!ci.code) return "—";
                        if (!ci.guessed) return countryLabel(ci.code);
                        return (
                          <span
                            className="acq-guess"
                            title={`Đoán theo múi giờ (${r.time_zone}). Vùng Windows ghi: ${ci.region || "trống"}`}
                          >
                            {countryLabel(ci.code)} ?
                          </span>
                        );
                      })()}
                    </td>
                    <td className="acq-small">{[r.os_language, r.time_zone].filter(Boolean).join(" · ") || "—"}</td>
                    <td>{sourceLabel(r) ? <span className="acq-tag src">{sourceLabel(r)}</span> : <span className="acq-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <details className="acq-help">
            <summary>Cách gắn nguồn cho link quảng cáo</summary>
            <div>
              YouTube: <span className="acq-mono">onetools-bim.com/en?utm_source=youtube&amp;utm_campaign=intl-video</span><br />
              Facebook: <span className="acq-mono">onetools-bim.com/?utm_source=facebook&amp;utm_campaign=vn-fb</span><br />
              Lượt tải trước 23/11/2026 không có nguồn/quốc gia (hiện là "chưa rõ").
            </div>
          </details>
        </>
      )}
    </div>
  );
}

// =====================================================================
// KEY CÒN HẠN (2026-12-02) — đếm key active/trial chưa hết hạn, chia 3 nhóm theo owner_name:
//   CDC (owner_name bắt đầu "CDC"), ONE (bắt đầu "ONE"), Khách hàng (còn lại, kể cả để trống).
// Dữ liệu từ RPC admin_active_licenses (sql/schema_admin_licenses.sql) - chỉ admin gọi được.
// =====================================================================
const LIC_GROUPS = [
  { key: "customer", label: "Khách hàng", note: "Không thuộc CDC / ONE" },
  { key: "cdc", label: "CDC", note: "owner_name bắt đầu bằng CDC" },
  { key: "one", label: "ONE", note: "owner_name bắt đầu bằng ONE" },
];
const LIC_TYPE_ORDER = ["team", "business", "lifetime", "pro", "dev_preview", "trial"];

// Gói Team = 3 dòng licenses (mỗi suất 1 dòng, chung team_id) -> gộp thành 1 "gói" để đếm và hiển thị (2026-12-29).
const licKind = (r) => (r.team_id ? "team" : r.license_type);
function licPlans(rows) {
  const plans = [];
  const byTeam = {};
  for (const r of rows) {
    if (!r.team_id) {
      plans.push({ id: r.id, kind: licKind(r), rows: [r] });
    } else if (byTeam[r.team_id]) {
      byTeam[r.team_id].rows.push(r);
    } else {
      plans.push((byTeam[r.team_id] = { id: r.team_id, kind: "team", rows: [r] }));
    }
  }
  for (const p of plans) {
    p.rows.sort((a, b) => (a.team_slot || 0) - (b.team_slot || 0));
    p.first = p.rows[0];
    p.used = p.rows.reduce((n, r) => n + Number(r.seats_used || 0), 0);
    p.seats = p.rows.reduce((n, r) => n + Number(r.max_seats || 0), 0);
    p.lastSeen = p.rows.map((r) => r.last_seen_at).filter(Boolean).sort().at(-1) || null;
  }
  return plans;
}

function licGroupOf(r) {
  const n = (r.owner_name || "").trim().toUpperCase();
  if (n.startsWith("CDC")) return "cdc";
  if (n.startsWith("ONE")) return "one";
  return "customer";
}

function daysLeft(expiresAt) {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

function LicensesManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [group, setGroup] = useState("customer");
  const [typeFilter, setTypeFilter] = useState("all");
  const [soonOnly, setSoonOnly] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase.rpc("admin_active_licenses");
    if (err) {
      setError("Chưa đọc được dữ liệu: " + err.message + " (Đã chạy sql/schema_admin_licenses.sql chưa?)");
      setRows([]);
    } else {
      setError("");
      setRows(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const plans = licPlans(rows);

  const summary = (g) => {
    const list = g === "all" ? plans : plans.filter((p) => licGroupOf(p.first) === g);
    const byType = {};
    for (const p of list) byType[p.kind] = (byType[p.kind] || 0) + 1;
    const types = Object.keys(byType).sort(
      (a, b) => (LIC_TYPE_ORDER.indexOf(a) + 99) % 99 - (LIC_TYPE_ORDER.indexOf(b) + 99) % 99,
    );
    return {
      keys: list.length,
      paid: list.filter((p) => p.kind !== "trial").length,
      seats: list.reduce((n, p) => n + p.seats, 0),
      used: list.reduce((n, p) => n + p.used, 0),
      soon: list.filter((p) => daysLeft(p.first.expires_at) <= 7).length,
      types: types.map((t) => [t, byType[t]]),
    };
  };

  const inGroup = group === "all" ? plans : plans.filter((p) => licGroupOf(p.first) === group);
  const typeOptions = ["all", ...Array.from(new Set(inGroup.map((p) => p.kind)))];
  const q = search.trim().toLowerCase();
  const list = inGroup
    .filter((p) => typeFilter === "all" || p.kind === typeFilter)
    .filter((p) => !soonOnly || daysLeft(p.first.expires_at) <= 14)
    .filter(
      (p) =>
        !q ||
        p.rows.some((r) =>
          [r.owner_name, r.email, r.license_key, r.buyer_email, r.invite_email].some((v) =>
            (v || "").toLowerCase().includes(q),
          ),
        ),
    );

  return (
    <div className="acq">
      <div className="acq-toolbar">
        <span className="acq-muted">Nhóm</span>
        <div className="acq-seg">
          {[...LIC_GROUPS, { key: "all", label: "Tất cả" }].map((g) => (
            <button
              key={g.key}
              className={group === g.key ? "on" : ""}
              onClick={() => { setGroup(g.key); setTypeFilter("all"); }}
            >
              {g.label}
            </button>
          ))}
        </div>
        <button className="acq-btn" onClick={load}>↻ Tải lại</button>
        <label className="acq-check">
          <input type="checkbox" checked={soonOnly} onChange={(e) => setSoonOnly(e.target.checked)} />
          Chỉ gói hết hạn trong 14 ngày
        </label>
      </div>

      {error && <p className="acq-error">{error}</p>}

      {loading ? (
        <p className="acq-muted">Đang tải...</p>
      ) : (
        <>
          <div className="acq-kpis">
            {LIC_GROUPS.map((g) => {
              const sm = summary(g.key);
              return (
                <div
                  key={g.key}
                  className={"acq-kpi lic-kpi" + (group === g.key ? " on" : "")}
                  onClick={() => { setGroup(g.key); setTypeFilter("all"); }}
                  title={g.note}
                >
                  <div className="acq-kpi-label">{g.label}</div>
                  <div className="acq-kpi-value">{sm.keys}</div>
                  <div className="acq-kpi-sub">
                    {sm.paid} trả phí · {sm.keys - sm.paid} trial · {sm.used}/{sm.seats} máy
                  </div>
                  <div className="lic-types">
                    {sm.types.map(([t, n]) => (
                      <span key={t} className={"lic-type " + t}>{t.toUpperCase()} {n}</span>
                    ))}
                  </div>
                  {sm.soon > 0 && <div className="lic-soon">{sm.soon} gói hết hạn trong 7 ngày</div>}
                </div>
              );
            })}
          </div>
          <p className="acq-muted" style={{ marginTop: 6 }}>
            Tổng cộng {plans.length} gói còn hạn (1 gói Team = 1 gói, dù có 3 suất). "x/y máy" = số máy đang chiếm ghế / tổng số ghế được cấp.
          </p>

          <div className="acq-section">
            Danh sách — {group === "all" ? "Tất cả" : LIC_GROUPS.find((g) => g.key === group)?.label} ({list.length})
          </div>
          <div className="acq-toolbar" style={{ marginBottom: 12 }}>
            <div className="acq-seg">
              {typeOptions.map((t) => (
                <button key={t} className={typeFilter === t ? "on" : ""} onClick={() => setTypeFilter(t)}>
                  {t === "all" ? "Mọi loại" : t.toUpperCase()}
                </button>
              ))}
            </div>
            <input
              className="lic-search"
              placeholder="Tìm tên, email, key..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="acq-card">
            <table className="acq-table acq-list">
              <thead>
                <tr>
                  <th>Loại</th><th>Chủ key</th><th>Email</th><th>Key</th>
                  <th>Hết hạn</th><th>Còn lại</th><th>Máy</th><th>Dùng gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {list.length === 0 && (
                  <tr><td className="acq-empty" colSpan={8}>Không có gói nào</td></tr>
                )}
                {list.map((p) => {
                  const r = p.first;
                  const d = daysLeft(r.expires_at);
                  const dayCls = "acq-nowrap " + (d <= 7 ? "lic-red" : d <= 14 ? "lic-amber" : "");
                  if (p.kind === "team") {
                    const taken = p.rows.filter((x) => x.email).length;
                    return (
                      <Fragment key={p.id}>
                        <tr className="lic-team">
                          <td><span className="lic-type team">TEAM</span></td>
                          <td>{r.owner_name || <span className="acq-muted">—</span>}</td>
                          <td className="acq-mono">{r.buyer_email || r.email || "—"}</td>
                          <td className="acq-nowrap">{taken}/{p.rows.length} suất đã dùng</td>
                          <td className="acq-nowrap">{new Date(r.expires_at).toLocaleDateString("vi-VN")}</td>
                          <td className={dayCls}>{d > 3650 ? "Vĩnh viễn" : d + " ngày"}</td>
                          <td className="acq-nowrap">{p.used}/{p.seats}</td>
                          <td className="acq-nowrap acq-small">
                            {p.lastSeen ? new Date(p.lastSeen).toLocaleDateString("vi-VN") : "—"}
                          </td>
                        </tr>
                        {p.rows.map((x) => (
                          <tr key={x.id} className="lic-slot">
                            <td className="acq-nowrap" colSpan={2}>Suất {x.team_slot}/{p.rows.length}</td>
                            <td className="acq-mono">
                              {x.email || (
                                <span className="acq-muted">
                                  {x.invite_email ? `Đã mời ${x.invite_email}, chờ nhận` : "Suất trống"}
                                </span>
                              )}
                            </td>
                            <td className="acq-mono acq-nowrap">{x.email ? x.license_key : <span className="acq-muted">{x.license_key}</span>}</td>
                            <td colSpan={2} />
                            <td className="acq-nowrap">{Number(x.seats_used || 0)}/{x.max_seats}</td>
                            <td className="acq-nowrap acq-small">
                              {x.last_seen_at ? new Date(x.last_seen_at).toLocaleDateString("vi-VN") : "—"}
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  }
                  return (
                    <tr key={p.id}>
                      <td><span className={"lic-type " + r.license_type}>{(r.license_type || "").toUpperCase()}</span></td>
                      <td>{r.owner_name || <span className="acq-muted">—</span>}</td>
                      <td className="acq-mono">{r.email || <span className="acq-muted">chưa gắn tài khoản</span>}</td>
                      <td className="acq-mono acq-nowrap">{r.license_key}</td>
                      <td className="acq-nowrap">{new Date(r.expires_at).toLocaleDateString("vi-VN")}</td>
                      <td className={dayCls}>
                        {d > 3650 ? "Vĩnh viễn" : d + " ngày"}
                      </td>
                      <td className="acq-nowrap">{Number(r.seats_used || 0)}/{r.max_seats}</td>
                      <td className="acq-nowrap acq-small">
                        {r.last_seen_at ? new Date(r.last_seen_at).toLocaleDateString("vi-VN") : "—"}
                      </td>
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

// =====================================================================
// QUẢN LÝ BẢN CẬP NHẬT (upload file cài đặt + thông tin phiên bản)
// =====================================================================
const EMPTY_RELEASE = {
  version: "",
  revit_versions: "2025 · 2026 · 2027",
  release_notes_vi: "",
  release_notes_en: "",
  is_latest: true,
};

// MỚI (2026-12-02): file cài đặt chuyển từ Supabase Storage sang Cloudflare R2 (Supabase Free chỉ có
// 5 GB egress/tháng). Trình duyệt xin link ký sẵn ở /api/admin/r2-upload-url rồi upload THẲNG lên R2;
// khách tải qua https://onetools-bim.com/download/<file> (app/download/[file]/route.js).
const SITE_URL = "https://onetools-bim.com";

async function sha256Hex(file) {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function uploadInstallerToR2(file, version, onProgress) {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Phiên đăng nhập đã hết, hãy đăng nhập lại.");

  const res = await fetch("/api/admin/r2-upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ version }),
  });
  const info = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(info.error || `Không lấy được link upload (HTTP ${res.status}).`);

  // Dùng XMLHttpRequest để hiện % tiến độ (fetch không báo tiến độ upload).
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", info.uploadUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded * 100) / e.total));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`R2 từ chối upload (HTTP ${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Lỗi mạng khi upload lên R2 (kiểm tra CORS của bucket)."));
    xhr.send(file);
  });

  return { fileName: info.fileName, downloadUrl: `${SITE_URL}/download/${info.fileName}` };
}

function ReleasesManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_RELEASE);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");

  // Sửa bản đã đăng: chỉnh lại thông tin (và có thể thay file cài đặt nếu cần) mà không phải xoá/đăng lại.
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_RELEASE);
  const [editFile, setEditFile] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState("");

  // Thống kê theo phiên bản (RPC admin_version_stats - chỉ admin gọi được):
  //   dl_total / dl_7d = lượt bấm "Tải về" trên web; upd_* = add-in tự cập nhật; link_* = mở thẳng link /download
  //   (2 loại sau do route app/download/[file] ghi, từ 2026-12-02); devices_30d = số máy đang chạy bản đó (30 ngày qua).
  const [stats, setStats] = useState({});
  const [statsError, setStatsError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data }, statsRes] = await Promise.all([
      supabase.from("releases").select("*").order("published_at", { ascending: false }),
      supabase.rpc("admin_version_stats"),
    ]);
    setRows(data || []);
    if (statsRes.error) {
      setStats({});
      setStatsError("Chưa đọc được thống kê: " + statsRes.error.message);
    } else {
      const map = {};
      for (const r of statsRes.data || []) map[r.ver ?? "__unknown__"] = r;
      setStats(map);
      setStatsError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setUploadMsg("Chưa chọn file .exe nào.");
      return;
    }
    if (!form.version.trim()) {
      setUploadMsg("Cần nhập số phiên bản (vd 1.5.0).");
      return;
    }

    const version = form.version.trim();
    if (rows.some((r) => r.version === version)) {
      setUploadMsg(`Bản ${version} đã có trong danh sách. Muốn thay file thì bấm "Sửa" ở dòng đó.`);
      return;
    }

    setUploading(true);

    try {
      setUploadMsg("Đang tính mã SHA256...");
      const sha256 = await sha256Hex(file);

      setUploadMsg("Đang tải file lên R2... 0%");
      const { fileName, downloadUrl } = await uploadInstallerToR2(file, version, (pct) =>
        setUploadMsg(`Đang tải file lên R2... ${pct}%`)
      );
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);

      setUploadMsg("Đang lưu thông tin phiên bản...");
      const { error: insertError } = await supabase.from("releases").insert([
        {
          version,
          file_name: fileName,
          download_url: downloadUrl,
          file_size_mb: Number(sizeMb),
          sha256,
          revit_versions: form.revit_versions,
          release_notes_vi: form.release_notes_vi,
          release_notes_en: form.release_notes_en,
          is_latest: form.is_latest,
        },
      ]);

      if (insertError) throw insertError;

      setUploadMsg("Đã đăng bản cập nhật thành công.");
      setForm(EMPTY_RELEASE);
      setFile(null);
      load();
    } catch (err) {
      setUploadMsg("Lỗi: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const markLatest = async (id) => {
    await supabase.from("releases").update({ is_latest: true }).eq("id", id);
    load();
  };

  // MỚI (2026-11-23, Autodesk App Store): đánh dấu bản này ĐÃ CÓ trên Autodesk App Store (Autodesk duyệt xong).
  // Edge Function activate-seat / confirm-seat-otp lấy bản on_store mới nhất để báo "có bản mới" cho khách cài
  // từ Store (channel = "store") — khách web vẫn theo cột "Mới nhất" như cũ.
  const toggleOnStore = async (row) => {
    const next = !row.on_store;
    if (next && !confirm(`Xác nhận bản ${row.version} ĐÃ được Autodesk duyệt và đang có trên Autodesk App Store?\nKhách cài bản Store đang dùng bản cũ hơn sẽ nhận thông báo cập nhật.`)) return;
    const { error } = await supabase.from("releases").update({ on_store: next }).eq("id", row.id);
    if (error) alert("Lỗi: " + error.message + "\n(Đã chạy sql/schema_store_channel.sql chưa?)");
    load();
  };

  const remove = async (row) => {
    if (!confirm(`Xoá bản ${row.version}? File cài đặt trên Cloudflare R2 không tự xoá theo, cần xoá thủ công nếu muốn dọn dẹp.`)) return;
    await supabase.from("releases").delete().eq("id", row.id);
    load();
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setEditForm({
      version: row.version || "",
      revit_versions: row.revit_versions || "",
      release_notes_vi: row.release_notes_vi || "",
      release_notes_en: row.release_notes_en || "",
      is_latest: row.is_latest,
    });
    setEditFile(null);
    setEditMsg("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(EMPTY_RELEASE);
    setEditFile(null);
    setEditMsg("");
  };

  const saveEdit = async () => {
    if (!editForm.version.trim()) {
      setEditMsg("Cần nhập số phiên bản (vd 1.5.0).");
      return;
    }

    setEditSaving(true);
    setEditMsg("");

    try {
      const payload = {
        version: editForm.version.trim(),
        revit_versions: editForm.revit_versions,
        release_notes_vi: editForm.release_notes_vi,
        release_notes_en: editForm.release_notes_en,
        is_latest: editForm.is_latest,
      };

      if (rows.some((r) => r.id !== editingId && r.version === payload.version)) {
        throw new Error(`Bản ${payload.version} đã có ở dòng khác.`);
      }

      // Chỉ thay file cài đặt trên R2 nếu admin có chọn file mới — để trống thì giữ nguyên file cũ.
      // File mới ghi đè đúng tên OneTools-Setup-<version>.exe trên R2, kèm SHA256 mới.
      if (editFile) {
        setEditMsg("Đang tính mã SHA256...");
        payload.sha256 = await sha256Hex(editFile);
        const { fileName, downloadUrl } = await uploadInstallerToR2(editFile, payload.version, (pct) =>
          setEditMsg(`Đang tải file lên R2... ${pct}%`)
        );
        payload.download_url = downloadUrl;
        payload.file_name = fileName;
        payload.file_size_mb = Number((editFile.size / (1024 * 1024)).toFixed(1));
        setEditMsg("Đang lưu thông tin phiên bản...");
      }

      const { error: updateError } = await supabase.from("releases").update(payload).eq("id", editingId);
      if (updateError) throw updateError;

      cancelEdit();
      load();
    } catch (err) {
      setEditMsg("Lỗi: " + err.message);
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-form">
        <h3 style={{ marginTop: 0 }}>Đăng bản cập nhật mới</h3>
        <div className="form-row">
          <label>File cài đặt (.exe)</label>
          <input type="file" accept=".exe" onChange={(e) => setFile(e.target.files[0])} />
        </div>
        <div className="form-row">
          <label>Số phiên bản (vd 1.5.0)</label>
          <input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
        </div>
        <div className="form-row">
          <label>Phiên bản Revit hỗ trợ</label>
          <input value={form.revit_versions} onChange={(e) => setForm({ ...form, revit_versions: e.target.value })} />
        </div>
        <div className="form-row">
          <label>Changelog (Tiếng Việt)</label>
          <textarea value={form.release_notes_vi} onChange={(e) => setForm({ ...form, release_notes_vi: e.target.value })} />
        </div>
        <div className="form-row">
          <label>Changelog (English)</label>
          <textarea value={form.release_notes_en} onChange={(e) => setForm({ ...form, release_notes_en: e.target.value })} />
        </div>
        <div className="form-row checkbox">
          <label>
            <input
              type="checkbox"
              checked={form.is_latest}
              onChange={(e) => setForm({ ...form, is_latest: e.target.checked })}
            />
            Đặt làm bản mới nhất (nút "Tải về" trên web sẽ trỏ tới bản này)
          </label>
        </div>
        <div className="form-actions">
          <button className="btn-primary" onClick={handleUpload} disabled={uploading}>
            {uploading ? "Đang xử lý..." : "Tải lên & Đăng"}
          </button>
        </div>
        {uploadMsg && <p style={{ fontSize: 13, marginTop: 10, color: "#A06C28" }}>{uploadMsg}</p>}
      </div>

      {editingId && (
        <div className="admin-form">
          <h3 style={{ marginTop: 0 }}>
            Sửa bản {rows.find((r) => r.id === editingId)?.version}
          </h3>
          <div className="form-row">
            <label>File hiện tại</label>
            <p style={{ margin: 0, fontSize: 13, color: "#6B6558" }} className="mono">
              {rows.find((r) => r.id === editingId)?.file_name}
            </p>
          </div>
          <div className="form-row">
            <label>Thay file cài đặt mới (.exe) — để trống nếu chỉ sửa thông tin bên dưới</label>
            <input type="file" accept=".exe" onChange={(e) => setEditFile(e.target.files[0])} />
          </div>
          <div className="form-row">
            <label>Số phiên bản (vd 1.5.0)</label>
            <input
              value={editForm.version}
              onChange={(e) => setEditForm({ ...editForm, version: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Phiên bản Revit hỗ trợ</label>
            <input
              value={editForm.revit_versions}
              onChange={(e) => setEditForm({ ...editForm, revit_versions: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Changelog (Tiếng Việt)</label>
            <textarea
              value={editForm.release_notes_vi}
              onChange={(e) => setEditForm({ ...editForm, release_notes_vi: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Changelog (English)</label>
            <textarea
              value={editForm.release_notes_en}
              onChange={(e) => setEditForm({ ...editForm, release_notes_en: e.target.value })}
            />
          </div>
          <div className="form-row checkbox">
            <label>
              <input
                type="checkbox"
                checked={editForm.is_latest}
                onChange={(e) => setEditForm({ ...editForm, is_latest: e.target.checked })}
              />
              Đặt làm bản mới nhất (nút "Tải về" trên web sẽ trỏ tới bản này)
            </label>
          </div>
          <div className="form-actions">
            <button className="btn-primary" onClick={saveEdit} disabled={editSaving}>
              {editSaving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
            <button className="btn-ghost" onClick={cancelEdit}>Huỷ</button>
          </div>
          {editMsg && <p style={{ fontSize: 13, marginTop: 10, color: "#C0392B" }}>{editMsg}</p>}
        </div>
      )}

      {loading ? (
        <p>Đang tải...</p>
      ) : (
        <>
        <ReleaseStatsSummary rows={rows} stats={stats} statsError={statsError} />
        <table className="admin-table">
          <thead>
            <tr>
              <th>Phiên bản</th><th>File</th><th>Dung lượng</th><th>Mới nhất</th>
              <th title="Bản này đã được Autodesk duyệt và có trên Autodesk App Store">Trên Store</th>
              <th>Ngày đăng</th>
              <th title="Số lượt bấm nút Tải về trên web (tổng / 7 ngày qua). Dòng nhỏ: lượt mở thẳng link /download (vd link trong mô tả YouTube)">Lượt tải web</th>
              <th title="Số lượt add-in tự tải bản cập nhật trong Revit (tổng / 7 ngày qua) - ghi từ 02/12/2026">Cập nhật</th>
              <th title="Số máy đang chạy phiên bản này, có mở OneTools trong 30 ngày qua">Máy đang dùng</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.version}</td>
                <td className="mono">{r.file_name}</td>
                <td>{r.file_size_mb} MB</td>
                <td>{r.is_latest ? "✓" : "—"}</td>
                <td>{r.on_store ? "✓" : "—"}</td>
                <td>{new Date(r.published_at).toLocaleDateString("vi-VN")}</td>
                <td>
                  {Number(stats[r.version]?.dl_total ?? 0)}
                  <span style={{ opacity: 0.55, fontSize: 12 }}> / {Number(stats[r.version]?.dl_7d ?? 0)} (7 ngày)</span>
                  {Number(stats[r.version]?.link_total ?? 0) > 0 && (
                    <div style={{ opacity: 0.55, fontSize: 12 }}>+ {Number(stats[r.version]?.link_total)} link</div>
                  )}
                </td>
                <td>
                  {Number(stats[r.version]?.upd_total ?? 0)}
                  <span style={{ opacity: 0.55, fontSize: 12 }}> / {Number(stats[r.version]?.upd_7d ?? 0)} (7 ngày)</span>
                </td>
                <td>{Number(stats[r.version]?.devices_30d ?? 0)}</td>
                <td className="actions">
                  <button onClick={() => startEdit(r)}>Sửa</button>
                  {!r.is_latest && <button onClick={() => markLatest(r.id)}>Đặt làm mới nhất</button>}
                  <button onClick={() => toggleOnStore(r)}>{r.on_store ? "Bỏ Store" : "Đã có trên Store"}</button>
                  <button className="danger" onClick={() => remove(r)}>Xoá</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </>
      )}
    </div>
  );
}

// Dòng tóm tắt phía trên bảng phiên bản: tổng lượt tải web, tổng máy hoạt động 30 ngày,
// số máy chưa rõ phiên bản (chưa mở Revit kể từ khi bắt đầu ghi phiên bản) và các phiên bản
// đang có máy dùng nhưng không còn trong danh sách phát hành (vd bản DEV/bản đã xoá).
function ReleaseStatsSummary({ rows, stats, statsError }) {
  if (statsError) {
    return <p style={{ fontSize: 13, color: "#C0392B", margin: "4px 0 12px" }}>{statsError}</p>;
  }
  const all = Object.values(stats);
  const totalDl = all.reduce((n, r) => n + Number(r.dl_total || 0), 0);
  const totalDl7 = all.reduce((n, r) => n + Number(r.dl_7d || 0), 0);
  const totalUpd = all.reduce((n, r) => n + Number(r.upd_total || 0), 0);
  const totalLink = all.reduce((n, r) => n + Number(r.link_total || 0), 0);
  const totalDevices = all.reduce((n, r) => n + Number(r.devices_30d || 0), 0);
  const unknown = Number(stats.__unknown__?.devices_30d || 0);
  const known = new Set(rows.map((r) => r.version));
  const others = all.filter((r) => r.ver && !known.has(r.ver) && Number(r.devices_30d || 0) > 0);

  return (
    <div style={{ fontSize: 13, margin: "4px 0 14px", lineHeight: 1.7, opacity: 0.9 }}>
      <div>
        Lượt tải web: <b>{totalDl}</b> (7 ngày qua: <b>{totalDl7}</b>)
        {totalLink > 0 && <> · Mở thẳng link: <b>{totalLink}</b></>}
        {" "}· Tự cập nhật: <b>{totalUpd}</b> · Máy hoạt động 30 ngày: <b>{totalDevices}</b>
        {unknown > 0 && <> · Chưa rõ phiên bản: <b>{unknown}</b></>}
      </div>
      {others.length > 0 && (
        <div style={{ opacity: 0.75 }}>
          Phiên bản khác đang dùng: {others.map((r) => `${r.ver} (${Number(r.devices_30d)} máy)`).join(", ")}
        </div>
      )}
    </div>
  );
}

// =====================================================================
// XEM PHẢN HỒI TỪ NGƯỜI DÙNG (kèm ảnh đính kèm)
// =====================================================================
// Ô trả lời cho từng dòng feedback — 2 cách gửi:
// 1) "Mở email" — luôn hoạt động ngay, không cần cấu hình gì, mở app email trên máy admin.
// 2) "Gửi qua hệ thống" — gửi thật từ trong trang web qua Edge Function + Resend (cần deploy trước,
//    xem sql/supabase-edge-function-reply-feedback/README.md để biết cách bật tính năng này).
function ReplyBox({ feedback }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [errorMsg, setErrorMsg] = useState("");

  const mailtoHref = `mailto:${feedback.sender_email}?subject=${encodeURIComponent(
    "Re: Phản hồi OneTools - " + feedback.license_key
  )}&body=${encodeURIComponent(text)}`;

  const sendViaSystem = async () => {
    if (!text.trim()) return;
    setStatus("sending");
    setErrorMsg("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

      const res = await fetch(`${supabaseUrl}/functions/v1/reply-feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          to: feedback.sender_email,
          licenseKey: feedback.license_key,
          originalMessage: feedback.message,
          replyMessage: text,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Lỗi ${res.status}`);
      }

      setStatus("sent");
      setText("");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err.message);
    }
  };

  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Nhập nội dung trả lời..."
        rows={2}
        style={{
          width: "100%",
          padding: 7,
          background: "#FFFFFF",
          border: "1px solid #D9D5CC",
          color: "#222",
          fontSize: 12.5,
          boxSizing: "border-box",
          marginBottom: 6,
          fontFamily: "inherit",
        }}
      />
      <div style={{ display: "flex", gap: 6 }}>
        <a
          href={mailtoHref}
          style={{
            fontSize: 11.5,
            padding: "5px 10px",
            border: "1px solid #D9D5CC",
            color: "#222",
            textDecoration: "none",
          }}
        >
          Mở email
        </a>
        <button
          onClick={sendViaSystem}
          disabled={status === "sending" || !text.trim()}
          style={{
            fontSize: 11.5,
            padding: "5px 10px",
            background: "#B98236",
            color: "#FFFFFF",
            border: "none",
            cursor: "pointer",
          }}
        >
          {status === "sending" ? "Đang gửi..." : "Gửi qua hệ thống"}
        </button>
      </div>
      {status === "sent" && <p style={{ color: "#2E8B57", fontSize: 11.5, marginTop: 4 }}>Đã gửi.</p>}
      {status === "error" && <p style={{ color: "#C0392B", fontSize: 11.5, marginTop: 4 }}>{errorMsg}</p>}
    </div>
  );
}

function FeedbackManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    const { data, error } = await supabase
      .from("feedback")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      setErrorMsg(
        "Không tải được danh sách phản hồi. Kiểm tra đã chạy sql/schema_feedback_access.sql chưa. Chi tiết: " +
          error.message
      );
      setLoading(false);
      return;
    }

    // Với mỗi dòng có ảnh đính kèm, tạo "signed URL" tạm thời (hết hạn sau 1 giờ) —
    // vì bucket feedback-attachments ở chế độ riêng tư, không thể dùng link công khai trực tiếp.
    const withImages = await Promise.all(
      (data || []).map(async (row) => {
        if (!row.image_path) return { ...row, imageUrl: null };
        const { data: signed, error: signErr } = await supabase.storage
          .from("feedback-attachments")
          .createSignedUrl(row.image_path, 3600);
        return { ...row, imageUrl: signErr ? null : signed?.signedUrl };
      })
    );

    setRows(withImages);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p>Đang tải...</p>;
  if (errorMsg) return <p style={{ color: "#C0392B", fontSize: 13 }}>{errorMsg}</p>;

  return (
    <div>
      {rows.length === 0 && <p style={{ color: "#6B6558", fontSize: 13 }}>Chưa có phản hồi nào.</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>License</th>
            <th>Người gửi</th>
            <th>Nội dung</th>
            <th>Phiên bản</th>
            <th>Ảnh</th>
            <th>Trả lời</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{r.license_key}</td>
              <td>
                <div>{r.sender_email}</div>
                <div style={{ color: "#6B6558", fontSize: 12 }}>{r.sender_phone}</div>
              </td>
              <td className="wrap" style={{ maxWidth: 320 }}>{r.message}</td>
              <td className="mono">{r.app_version}</td>
              <td>
                {r.imageUrl ? (
                  <img
                    src={r.imageUrl}
                    alt="Ảnh đính kèm"
                    style={{ width: 64, height: 64, objectFit: "cover", cursor: "pointer", border: "1px solid #D9D5CC" }}
                    onClick={() => setLightboxUrl(r.imageUrl)}
                  />
                ) : r.image_path ? (
                  <span style={{ color: "#C0392B", fontSize: 12 }}>Lỗi tải ảnh</span>
                ) : (
                  <span style={{ color: "#6B6558", fontSize: 12 }}>—</span>
                )}
              </td>
              <td className="wrap" style={{ minWidth: 220 }}>
                <ReplyBox feedback={r} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
            cursor: "zoom-out",
            padding: 24,
          }}
        >
          <img src={lightboxUrl} alt="Ảnh đính kèm phóng to" style={{ maxWidth: "90%", maxHeight: "90%", objectFit: "contain" }} />
        </div>
      )}
    </div>
  );
}

// =====================================================================
// THÔNG BÁO GỬI TỚI ADD-IN (2026-12-10) — khuyến mại / tin mới / lưu ý, hiện trong Revit (hộp nhỏ góc dưới-phải
// + chấm đỏ trên nút ONETOOLS / Support) mà KHÔNG cần phát hành bản add-in mới.
// Bảng announcements + announcement_events: sql/schema_announcements.sql. Add-in lấy qua Edge Function
// supabase/functions/get-announcements (lọc theo đối tượng / kênh / phiên bản / thời gian).
// =====================================================================
const ANN_AUDIENCES = [
  { key: "guest", label: "Chưa đăng nhập" },
  { key: "trial", label: "Đang dùng thử (Trial)" },
  { key: "free", label: "Hết hạn / bản Free" },
  { key: "pro", label: "Đã mua (Pro)" },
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
  kind: "promo",
  title_vi: "",
  title_en: "",
  body_vi: "",
  body_en: "",
  link_url: "",
  button_vi: "",
  button_en: "",
  audience: ["all"],
  channel: "web",
  min_version: "",
  max_version: "",
  starts_at: "",
  ends_at: "",
  show_toast: true,
  priority: 0,
  is_active: true,
};

function AnnouncementsManager() {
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
    setLoadError(error ? error.message + " — có thể chưa chạy sql/schema_announcements.sql trong Supabase." : "");
    setRows(data || []);
    const { data: st } = await supabase.rpc("announcement_stats");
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
    if (link && !/^https?:\/\//i.test(link)) {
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
      channel: form.channel,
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
    await supabase.from("announcements").delete().eq("id", id);
    load();
  };

  const toggleActive = async (r) => {
    await supabase.from("announcements").update({ is_active: !r.is_active }).eq("id", r.id);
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
        Thông báo hiện trong Revit ở các máy đã cài OneTools (bản có tính năng Thông báo trở lên): hộp nhỏ góc dưới-phải
        1 lần + chấm đỏ trên nút ONETOOLS / Support cho tới khi người dùng mở xem. Add-in lấy thông báo mỗi lần mở Revit —
        sửa / tắt ở đây là có hiệu lực từ lần mở Revit tiếp theo.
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
            <th>Loại</th><th>Tiêu đề (VI)</th><th>Gửi tới</th><th>Kênh</th><th>Thời gian</th><th>Trạng thái</th>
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
                <td>{r.channel === "all" ? "Web + Store" : r.channel === "store" ? "Store" : "Web"}</td>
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
          <div className="form-row">
            <label>Kênh</label>
            <select style={selectStyle} value={form.channel} onChange={set("channel")}>
              <option value="web">Bản web (onetools-bim.com)</option>
              <option value="store">Bản Autodesk App Store</option>
              <option value="all">Cả hai</option>
            </select>
          </div>
        </div>
        {form.channel !== "web" && form.kind === "promo" && (
          <p style={{ color: "#A06C28", fontSize: 12.5, marginTop: -6 }}>
            Lưu ý: Autodesk có thể không cho bản Store quảng cáo / dẫn link mua ngoài Store — nên để khuyến mại chỉ cho bản web.
          </p>
        )}
        <div className="form-row"><label>Tiêu đề (VI)</label><input value={form.title_vi} onChange={set("title_vi")} placeholder="vd: Giảm 30% gói Pro đến hết 31/12" /></div>
        <div className="form-row"><label>Tiêu đề (EN)</label><input value={form.title_en} onChange={set("title_en")} placeholder="e.g. 30% off Pro until Dec 31" /></div>
        <div className="form-row"><label>Nội dung (VI) — không bắt buộc, hộp nhỏ hiện tối đa ~4 dòng</label><textarea value={form.body_vi} onChange={set("body_vi")} rows={3} /></div>
        <div className="form-row"><label>Nội dung (EN)</label><textarea value={form.body_en} onChange={set("body_en")} rows={3} /></div>
        <div className="form-row"><label>Link khi bấm nút — không bắt buộc (để trống = không có nút)</label><input value={form.link_url} onChange={set("link_url")} placeholder="https://onetools-bim.com/#pricing" /></div>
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
          <div className="form-row"><label>Chỉ máy từ phiên bản — không bắt buộc</label><input value={form.min_version} onChange={set("min_version")} placeholder="vd: 1.4.2" /></div>
          <div className="form-row"><label>Đến phiên bản — không bắt buộc</label><input value={form.max_version} onChange={set("max_version")} placeholder="vd: 1.4.9" /></div>
        </div>
        <div style={two}>
          <div className="form-row"><label>Độ ưu tiên (số lớn hiện trước)</label><input type="number" value={form.priority} onChange={set("priority")} /></div>
          <div />
        </div>
        <div className="form-row checkbox">
          <label><input type="checkbox" checked={form.show_toast} onChange={(e) => setForm({ ...form, show_toast: e.target.checked })} /> Hiện hộp nhỏ góc dưới-phải Revit (1 lần mỗi máy). Bỏ tick = chỉ chấm đỏ trên nút ONETOOLS.</label>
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
          <span style={{ fontSize: 13, color: "#6B6558", fontWeight: 600 }}>XEM TRƯỚC TRONG REVIT</span>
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

// Mô phỏng hộp nhỏ của add-in (AnnouncementToast trong License\AnnouncementWindows.cs)
function AnnouncementToastPreview({ form, en }) {
  const color = ANN_KIND_COLORS[form.kind] || "#2C6FB7";
  const kindLabel = en ? { promo: "Promotion", news: "News", warning: "Notice" }[form.kind] : ANN_KINDS[form.kind];
  const title = (en ? form.title_en : form.title_vi) || (en ? form.title_vi : form.title_en) || (en ? "Title" : "Tiêu đề");
  const body = (en ? form.body_en : form.body_vi) || (en ? form.body_vi : form.body_en);
  const btn = (en ? form.button_en : form.button_vi) || (en ? "Learn more" : "Xem chi tiết");
  const btnStyle = { padding: "4px 12px", fontSize: 12, border: "1px solid #ADADAD", background: "#E1E1E1", fontFamily: "Segoe UI, sans-serif", marginLeft: 8 };
  return (
    <div style={{ width: 360, background: "#fff", border: "1px solid #9A9A9A", boxShadow: "0 4px 16px rgba(0,0,0,0.18)", fontFamily: "Segoe UI, sans-serif", fontSize: 12, color: "#222" }}>
      <div style={{ height: 22, background: "#fff", borderBottom: "1px solid #E5E5E5", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 8px", fontSize: 11.5 }}>
        <span>OneTools</span><span style={{ color: "#555" }}>✕</span>
      </div>
      <div style={{ display: "flex" }}>
        <div style={{ width: 4, background: color }} />
        <div style={{ padding: "12px 14px", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <img src="/logo.png" alt="" width={18} height={18} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            <span style={{ background: color + "22", color, fontSize: 11, fontWeight: 600, padding: "1px 6px", borderRadius: 3 }}>{kindLabel}</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4, whiteSpace: "pre-wrap" }}>{title}</div>
          {body && (
            <div style={{ color: "#606060", whiteSpace: "pre-wrap", maxHeight: 70, overflow: "hidden" }}>{body}</div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
            {form.link_url.trim() && (
              <button style={{ ...btnStyle, marginLeft: 0, background: "#B87333", borderColor: "#B87333", color: "#fff", fontWeight: 600 }}>{btn}</button>
            )}
            <button style={{ ...btnStyle, marginLeft: form.link_url.trim() ? 8 : 0 }}>{en ? "View all" : "Xem tất cả"}</button>
            <button style={btnStyle}>{en ? "Later" : "Để sau"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const adminStyles = `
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
  .lic-type.business, .lic-type.team { color: #6A3D8F; border-color: #D8C6E8; background: #F4EEFA; }
  .lic-type.lifetime { color: #8A5A1C; border-color: #E6CFA8; background: #FBF3E6; }
  .acq-table.acq-list tbody tr.lic-team td { background: #F6F0FB; font-weight: 600; }
  .acq-table.acq-list tbody tr.lic-slot td { background: #FCFAFE; color: #4A4538; font-size: 13.5px; }
  .acq-table.acq-list tbody tr.lic-slot td:first-child { padding-left: 34px; color: #6B6558; }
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
`;
