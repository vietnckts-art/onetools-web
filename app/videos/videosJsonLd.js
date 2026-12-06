import { toolSlug, toolContentPlain } from "../../lib/toolContent";

// SEO (2026-12-06): danh sách VideoObject (JSON-LD) để Google hiểu trang có video hướng dẫn và có thể
// hiện kết quả dạng video. Video trùng YouTube ID chỉ khai báo 1 lần.
export function buildVideosJsonLd(videos, lang) {
  const isEn = lang === "en";
  const pageUrl = isEn ? "https://www.onetools-bim.com/en/videos" : "https://www.onetools-bim.com/videos";
  const seen = new Set();
  const items = [];

  for (const v of videos || []) {
    const id = String(v.youtube_id || "").trim();
    if (!/^[\w-]{11}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const name = (isEn ? v.name_en : v.name_vi || v.name_en || "").trim();
    const short = (isEn ? v.desc_en : v.desc_vi) || "";
    const long = toolContentPlain(isEn ? v.content_en : v.content_vi);
    items.push({
      "@type": "ListItem",
      position: items.length + 1,
      url: `${pageUrl}#${toolSlug(v)}`,
      item: {
        "@type": "VideoObject",
        name: `${name} – OneTools for Revit`,
        description: (long || short || name).slice(0, 1000),
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        uploadDate: v.created_at || undefined,
        embedUrl: `https://www.youtube.com/embed/${id}`,
        contentUrl: `https://www.youtube.com/watch?v=${id}`,
        inLanguage: isEn ? "en" : "vi",
      },
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: isEn ? "OneTools for Revit – tutorial videos" : "Video hướng dẫn OneTools cho Revit",
    itemListElement: items,
  };
}
