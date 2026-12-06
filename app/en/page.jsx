import { headers } from "next/headers";
import LandingClient from "../LandingClient";
import { getLandingData, buildSoftwareJsonLd } from "../../lib/getLandingData";

// SEO (2026-12-06): "/en" giờ là trang TIẾNG ANH THẬT, render sẵn nội dung trên server (trước đây chỉ hiện
// "Redirecting…" rồi dùng JS chuyển về "/" → Google không index được bản tiếng Anh). Link quảng cáo quốc tế
// (/en?utm_source=...) vẫn dùng được nguyên như cũ — UTM được ghi nhận ngay tại trang này.
const TITLE_EN = "OneTools – Revit Add-in Suite for BIM Automation";
const DESC_EN =
  "OneTools – a suite of Autodesk Revit add-ins for Revit 2025–2027: batch dimensions, sheets & views, model checking, MEP tools and more. Automate everything from small details to complex BIM workflows. Free 15-day trial.";

export const metadata = {
  title: TITLE_EN,
  description: DESC_EN,
  alternates: {
    canonical: "https://www.onetools-bim.com/en",
    languages: {
      vi: "https://www.onetools-bim.com/",
      en: "https://www.onetools-bim.com/en",
      "x-default": "https://www.onetools-bim.com/",
    },
  },
  openGraph: {
    title: TITLE_EN,
    description: DESC_EN,
    url: "https://www.onetools-bim.com/en",
    siteName: "OneTools",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    locale: "en_US",
    type: "website",
  },
};

export const revalidate = 60;

export default async function EnPage() {
  const { videos, plans, release } = await getLandingData();
  const country = headers().get("x-vercel-ip-country") || null;
  const jsonLd = buildSoftwareJsonLd({ lang: "en", plans, release });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingClient videos={videos} plans={plans} release={release} country={country} initialLang="en" />
    </>
  );
}
