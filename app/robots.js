// SEO (2026-12-06): robots.txt tự sinh — Next.js phục vụ tại https://www.onetools-bim.com/robots.txt.
// Cho phép bot quét trang công khai, chặn các trang riêng tư (quản trị, tài khoản, thanh toán, API).
export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/account",
          "/team-invite",
          "/checkout",
          "/api/",
          "/download/",
          "/welcome",
          "/reset-password",
          "/autodesk-store",
        ],
      },
    ],
    sitemap: "https://www.onetools-bim.com/sitemap.xml",
    host: "https://www.onetools-bim.com",
  };
}
