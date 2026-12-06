// SEO (2026-12-06): sitemap.xml tự sinh — Next.js phục vụ tại https://www.onetools-bim.com/sitemap.xml.
// Nhớ gửi đường dẫn này trong Google Search Console (Sơ đồ trang web).
// Khi thêm trang mới cần Google index (VD trang riêng cho từng công cụ), thêm vào danh sách dưới.
const BASE = "https://www.onetools-bim.com";

export default function sitemap() {
  const now = new Date();
  const home = {
    vi: `${BASE}/`,
    en: `${BASE}/en`,
  };
  // MỚI (2026-12-06): trang hướng dẫn từng công cụ, 2 ngôn ngữ.
  const guide = {
    vi: `${BASE}/videos`,
    en: `${BASE}/en/videos`,
  };

  return [
    {
      url: `${BASE}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: home },
    },
    {
      url: `${BASE}/en`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: home },
    },
    {
      url: `${BASE}/videos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
      alternates: { languages: guide },
    },
    {
      url: `${BASE}/en/videos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
      alternates: { languages: guide },
    },
    { url: `${BASE}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/refund-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
