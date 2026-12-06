import { headers } from "next/headers";
import LandingClient from "./LandingClient";
import { getLandingData, buildSoftwareJsonLd } from "../lib/getLandingData";

// Server Component — lấy dữ liệu công khai (video, gói giá, bản cập nhật mới nhất) từ Supabase trên server
// rồi truyền xuống phần giao diện tương tác (LandingClient).
//
// SEO (2026-12-06): "/" là bản TIẾNG VIỆT, "/en" là bản TIẾNG ANH (app/en/page.jsx). Cả hai đều render
// sẵn nội dung trên server để Google/Bing/Facebook đọc được, và khai báo hreflang trỏ chéo nhau.
const TITLE_VI = "OneTools – Bộ Add-in cho Autodesk Revit | Tự động hoá BIM";
const DESC_VI =
  "OneTools – bộ add-in cho Autodesk Revit 2025–2027: ghi kích thước hàng loạt, quản lý sheet/view, kiểm tra mô hình, công cụ MEP… Tự động hoá từ chi tiết nhỏ đến quy trình BIM phức tạp. Dùng thử miễn phí 15 ngày.";

export const metadata = {
  title: TITLE_VI,
  description: DESC_VI,
  alternates: {
    canonical: "https://www.onetools-bim.com/",
    languages: {
      vi: "https://www.onetools-bim.com/",
      en: "https://www.onetools-bim.com/en",
      "x-default": "https://www.onetools-bim.com/",
    },
  },
  openGraph: {
    title: TITLE_VI,
    description: DESC_VI,
    url: "https://www.onetools-bim.com/",
    siteName: "OneTools",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    locale: "vi_VN",
    type: "website",
  },
};

export const revalidate = 60; // Tự tải lại dữ liệu mới sau mỗi 60 giây

export default async function Page() {
  const { videos, plans, release } = await getLandingData();

  // Vercel tự thêm header này = mã quốc gia 2 ký tự đoán từ IP khách (VD: "GB", "VN") — truyền xuống để
  // Paddle.PricePreview() hiện giá đúng khu vực. Không có header thì để trống, Paddle tự nhận diện phía client.
  const country = headers().get("x-vercel-ip-country") || null;
  const jsonLd = buildSoftwareJsonLd({ lang: "vi", plans, release });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingClient videos={videos} plans={plans} release={release} country={country} initialLang="vi" />
    </>
  );
}
