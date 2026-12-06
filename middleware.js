import { NextResponse } from "next/server";

// SEO (2026-12-06): gắn header "x-ot-lang" để app/layout.jsx đặt đúng <html lang> theo đường dẫn:
// "/en" và "/en/..." = tiếng Anh, còn lại = tiếng Việt.
export function middleware(request) {
  const { pathname } = request.nextUrl;
  const lang = pathname === "/en" || pathname.startsWith("/en/") ? "en" : "vi";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-ot-lang", lang);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // Bỏ qua file tĩnh, ảnh, API và route tải file — chỉ chạy cho các trang.
  matcher: ["/((?!_next/static|_next/image|api|download|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|xml|txt)$).*)"],
};
