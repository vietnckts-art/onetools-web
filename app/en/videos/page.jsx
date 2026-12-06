import VideosPageClient from "../../videos/VideosPageClient";
import { getAllVideos } from "../../../lib/getLandingData";
import { buildVideosJsonLd } from "../../videos/videosJsonLd";

// SEO (2026-12-06): bản TIẾNG ANH của trang hướng dẫn (bản tiếng Việt: app/videos/page.jsx).
export const revalidate = 60;

const TITLE = "OneTools User Guide – Videos & Features of Every Revit Tool";
const DESC =
  "Tutorial videos and detailed descriptions of every OneTools add-in for Autodesk Revit: Quick 3D View, LOD Check, Space & Room Layout, batch dimensioning for grids, columns and piles, DWG/PDF/Excel export, room finishes…";

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: {
    canonical: "https://www.onetools-bim.com/en/videos",
    languages: {
      vi: "https://www.onetools-bim.com/videos",
      en: "https://www.onetools-bim.com/en/videos",
      "x-default": "https://www.onetools-bim.com/videos",
    },
  },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: "https://www.onetools-bim.com/en/videos",
    siteName: "OneTools",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    locale: "en_US",
    type: "website",
  },
};

export default async function EnVideosPage() {
  const videos = await getAllVideos();
  const jsonLd = buildVideosJsonLd(videos, "en");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <VideosPageClient videos={videos} lang="en" />
    </>
  );
}
