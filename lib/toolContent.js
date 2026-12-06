// MỚI (2026-12-06, SEO): tiện ích cho nội dung chi tiết từng công cụ (cột content_vi / content_en của
// bảng tool_videos) — dùng ở trang /videos, /en/videos và link "Xem chi tiết" trên trang chủ.

// Đường dẫn neo cho từng công cụ, tạo từ tên tiếng Anh: "Grid & Level 2D/3D" → "grid-level-2d-3d".
// Dùng cho link dạng /videos#lod-check (gắn vào mô tả YouTube, chia sẻ...). Đổi tên tiếng Anh trong
// admin thì đường dẫn neo đổi theo.
export function toolSlug(tool) {
  const base = String(tool?.name_en || tool?.name_vi || tool?.code || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `tool-${tool?.code || "x"}`;
}

// Đọc nội dung dạng chữ thường thành các khối hiển thị:
//   - các đoạn cách nhau bằng dòng trống → đoạn văn
//   - dòng bắt đầu bằng "• ", "- " hoặc "* " → gạch đầu dòng
export function parseToolContent(text) {
  const blocks = [];
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  let para = [];
  let list = null;

  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  const flushList = () => {
    if (list && list.length) blocks.push({ type: "ul", items: list });
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    const bullet = line.match(/^(?:•|-|\*)\s+(.*)$/);
    if (bullet) {
      flushPara();
      if (!list) list = [];
      list.push(bullet[1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

// Văn bản thuần (bỏ ký hiệu gạch đầu dòng) — dùng cho mô tả JSON-LD.
export function toolContentPlain(text) {
  return parseToolContent(text)
    .map((b) => (b.type === "p" ? b.text : b.items.join("; ")))
    .join(" ")
    .trim();
}
