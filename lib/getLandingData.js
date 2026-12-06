import { createClient } from "@supabase/supabase-js";

// SEO (2026-12-06): tách từ app/page.jsx để trang chủ "/" (tiếng Việt) và "/en" (tiếng Anh) dùng chung.
// Chạy trên server lúc render — lấy dữ liệu công khai (video, gói giá, bản cập nhật mới nhất) từ Supabase.
export async function getLandingData() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Chưa cấu hình biến môi trường Supabase → trả dữ liệu rỗng, trang vẫn build và chạy được.
  if (!supabaseUrl || !supabaseAnonKey) {
    return { videos: [], plans: [], release: null };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const [videosRes, plansRes, releaseRes] = await Promise.all([
      supabase
        .from("tool_videos")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("pricing_plans")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("releases")
        .select("*")
        .eq("is_latest", true)
        .limit(1)
        .maybeSingle(),
    ]);

    return {
      videos: videosRes.data || [],
      plans: plansRes.data || [],
      release: releaseRes.data || null,
    };
  } catch (err) {
    console.error("[Supabase] Lỗi khi tải dữ liệu trang chủ:", err.message);
    return { videos: [], plans: [], release: null };
  }
}

// Đổi giá dạng text ('990.000', '$40', 'Liên hệ') thành số; không đọc được thì trả null.
function toNumber(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return raw;
  const digits = String(raw).replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

// Dữ liệu có cấu trúc (JSON-LD) giúp Google hiểu đây là phần mềm có giá, chạy trên Windows.
export function buildSoftwareJsonLd({ lang, plans, release }) {
  const isEn = lang === "en";
  const url = isEn ? "https://www.onetools-bim.com/en" : "https://www.onetools-bim.com/";

  const offers = (plans || [])
    .filter((p) => !p.is_contact)
    .map((p) => {
      const price = isEn ? toNumber(p.price_usd) : toNumber(p.price);
      if (!price) return null;
      return {
        "@type": "Offer",
        name: isEn ? p.name_en : p.name_vi,
        price: String(price),
        priceCurrency: isEn ? "USD" : "VND",
        url: url + "#pricing",
      };
    })
    .filter(Boolean);

  const data = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "OneTools",
    alternateName: ["OneTools BIM", "OneTools for Revit"],
    applicationCategory: "DesignApplication",
    applicationSubCategory: "Autodesk Revit add-in",
    operatingSystem: "Windows 10, Windows 11",
    url,
    image: "https://www.onetools-bim.com/og-image.png",
    inLanguage: isEn ? "en" : "vi",
    description: isEn
      ? "OneTools is a suite of Autodesk Revit add-ins (Revit 2025–2027) that automates BIM work: batch dimensions for grids, levels and columns, sheets and views, model checking, MEP tools and more."
      : "OneTools là bộ add-in cho Autodesk Revit (Revit 2025–2027) giúp tự động hoá công việc BIM: ghi kích thước hàng loạt cho trục, cao độ, cột; quản lý sheet và view; kiểm tra mô hình; công cụ MEP và nhiều hơn nữa.",
    publisher: {
      "@type": "Organization",
      name: "ONE-ARCHITECTURE CO., LTD",
      url: "https://www.onetools-bim.com/",
      logo: "https://www.onetools-bim.com/logo.png",
    },
  };
  if (release?.version) data.softwareVersion = release.version;
  if (offers.length) data.offers = offers;
  return data;
}

// MỚI (2026-12-06): toàn bộ video đã đăng — dùng chung cho /videos (VI) và /en/videos (EN).
export async function getAllVideos() {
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
