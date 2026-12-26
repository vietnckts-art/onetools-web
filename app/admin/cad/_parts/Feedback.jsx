"use client";

import { useEffect, useState } from "react";
import { supabaseCad } from "../../../../lib/supabaseCad";
import { time } from "./shared";

const supabase = supabaseCad();

export default function Feedback() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(200).then(({ data, error: e }) => {
      setError(e ? "Chưa đọc được dữ liệu: " + e.message : "");
      setRows(data || []);
    });
  }, []);

  const openImage = async (path) => {
    const tab = window.open("", "_blank"); // mở trước khi chờ mạng, nếu không trình duyệt chặn
    const { data, error: e } = await supabase.storage.from("feedback-attachments").createSignedUrl(path, 300);
    if (e || !tab) {
      tab?.close();
      return alert("Không mở được ảnh" + (e ? ": " + e.message : "."));
    }
    tab.opener = null;
    tab.location = data.signedUrl;
  };

  if (!rows) return <p>Đang tải...</p>;
  return (
    <>
      {error && <p className="acq-error">{error}</p>}
      <table className="admin-table">
        <thead><tr><th>Thời gian</th><th>Người gửi</th><th>Nội dung</th><th>Phiên bản</th><th></th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5} className="acq-empty">Chưa có phản hồi nào</td></tr>}
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="acq-nowrap">{time(r.created_at)}</td>
              <td><a href={`mailto:${encodeURIComponent(r.account_email || "")}?subject=${encodeURIComponent("Phản hồi OneTools CAD")}`}>{r.account_email}</a><div className="acq-small">{r.sender_phone}</div></td>
              <td className="wrap" style={{ whiteSpace: "pre-wrap" }}>{r.message}</td>
              <td>{r.app_version}<div className="acq-small">{r.cad_version}</div></td>
              <td className="actions">{r.image_path && <button onClick={() => openImage(r.image_path)}>Xem ảnh</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
