import { createClient } from "@supabase/supabase-js";
import VideosPageClient from "./VideosPageClient";

async function getAllVideos() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) return [];

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data } = await supabase
      .from("tool_videos")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true });
    return data || [];
  } catch (err) {
    console.error("[Supabase] Lỗi khi tải danh sách video:", err.message);
    return [];
  }
}

export const revalidate = 60;

// SEO (2026-12-06): trang này trước đây không có metadata riêng nên dùng chung tiêu đề/canonical với trang chủ.
export const metadata = {
  title: "Video hướng dẫn OneTools – Add-in cho Autodesk Revit",
  description:
    "Toàn bộ video hướng dẫn sử dụng các công cụ OneTools trong Autodesk Revit: ghi kích thước hàng loạt, trục & cao độ, sheet & view, kiểm tra mô hình, MEP…",
  alternates: { canonical: "https://www.onetools-bim.com/videos" },
  openGraph: {
    title: "Video hướng dẫn OneTools – Add-in cho Autodesk Revit",
    url: "https://www.onetools-bim.com/videos",
    siteName: "OneTools",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    type: "website",
  },
};

export default async function VideosPage() {
  const videos = await getAllVideos();
  return <VideosPageClient videos={videos} />;
}
