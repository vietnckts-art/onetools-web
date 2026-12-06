import VideosPageClient from "./VideosPageClient";
import { getAllVideos } from "../../lib/getLandingData";
import { buildVideosJsonLd } from "./videosJsonLd";

// SEO (2026-12-06): "/videos" = trang hướng dẫn TIẾNG VIỆT, "/en/videos" = bản TIẾNG ANH (app/en/videos/page.jsx).
// Mỗi công cụ có video + mô tả + nội dung chi tiết (cột content_vi/content_en) và đường dẫn neo riêng,
// VD /videos#lod-check. Google đọc được cả phần "Xem chi tiết" đang thu gọn.
export const revalidate = 60;

const TITLE = "Hướng dẫn sử dụng OneTools – Video & tính năng từng công cụ Revit";
const DESC =
  "Video hướng dẫn và mô tả chi tiết từng công cụ OneTools cho Autodesk Revit: Quick 3D View, LOD Check, Space & Room Layout, ghi kích thước hàng loạt trục, cột, cọc, xuất DWG/PDF/Excel, hoàn thiện phòng…";

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: {
    canonical: "https://www.onetools-bim.com/videos",
    languages: {
      vi: "https://www.onetools-bim.com/videos",
      en: "https://www.onetools-bim.com/en/videos",
      "x-default": "https://www.onetools-bim.com/videos",
    },
  },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: "https://www.onetools-bim.com/videos",
    siteName: "OneTools",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    locale: "vi_VN",
    type: "website",
  },
};

export default async function VideosPage() {
  const videos = await getAllVideos();
  const jsonLd = buildVideosJsonLd(videos, "vi");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <VideosPageClient videos={videos} lang="vi" />
    </>
  );
}
