"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toolSlug, parseToolContent } from "../../lib/toolContent";

const STRINGS = {
  vi: {
    title: "Hướng dẫn sử dụng OneTools",
    intro:
      "Video hướng dẫn và mô tả chi tiết từng công cụ trong bộ add-in OneTools cho Autodesk Revit 2025–2027. Bấm vào video để xem ngay, hoặc mở \"Xem chi tiết\" để đọc tính năng của công cụ.",
    back: "← Về trang chủ",
    home: "/",
    watchLabel: (name) => `Xem video ${name}`,
    more: "Xem chi tiết",
    less: "Thu gọn",
    empty: "Chưa có video nào được đăng.",
    cta: "Tải OneTools – dùng thử miễn phí 15 ngày",
  },
  en: {
    title: "OneTools User Guide",
    intro:
      "Tutorial videos and detailed descriptions of every tool in the OneTools add-in suite for Autodesk Revit 2025–2027. Play a video right here, or open \"Details\" to read what the tool does.",
    back: "← Back to home",
    home: "/en",
    watchLabel: (name) => `Watch ${name} video`,
    more: "Details",
    less: "Hide details",
    empty: "No videos published yet.",
    cta: "Download OneTools – free 15-day trial",
  },
};

// SEO (2026-12-06): ngôn ngữ theo ĐƯỜNG DẪN — "/videos" = tiếng Việt, "/en/videos" = tiếng Anh (giống trang
// chủ). Khách từng chọn tiếng Anh mà mở "/videos" sẽ được đưa sang "/en/videos".
function readSavedLang() {
  try {
    const saved = window.localStorage.getItem("onetools-lang");
    if (saved === "vi" || saved === "en") return saved;
  } catch (e) {}
  return null;
}

function VideoCard({ tool, lang, initiallyOpen }) {
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  // Mở sẵn phần chi tiết khi khách vào bằng link neo (VD /videos#lod-check).
  useEffect(() => {
    if (initiallyOpen) setOpen(true);
  }, [initiallyOpen]);
  const t = STRINGS[lang];
  // Đồng bộ với VideoCard ở trang chủ (app/LandingClient.jsx, 2026-10-19): video chưa có youtubeId
  // thật giữ nguyên nền tối trơn, không cố load thumbnail hỏng.
  const hasVideo = Boolean(tool.youtubeId);
  return (
    <article className="video-card" id={tool.slug}>
      <div className="video-card-code">{tool.code}</div>
      <div className="video-frame">
        {playing ? (
          <iframe
            width="100%"
            height="100%"
            src={`https://www.youtube.com/embed/${tool.youtubeId}?autoplay=1`}
            title={tool.name}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : hasVideo ? (
          <>
            <img
              className="video-thumb"
              src={`https://img.youtube.com/vi/${tool.youtubeId}/hqdefault.jpg`}
              alt={`${tool.name} – OneTools for Revit`}
              loading="lazy"
            />
            <button className="video-play-btn" onClick={() => setPlaying(true)} aria-label={t.watchLabel(tool.name)}>
              <span className="video-play-circle">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M6 4L16 10L6 16V4Z" fill="#FFFFFF" />
                </svg>
              </span>
            </button>
          </>
        ) : null}
      </div>
      <h3>{tool.name}</h3>
      <p>{tool.desc}</p>
      {/* MỚI (2026-12-06, SEO): nội dung chi tiết thu gọn — vẫn nằm sẵn trong HTML nên Google đọc được. */}
      {tool.blocks.length > 0 && (
        <details className="tool-details" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary>{open ? t.less : t.more}</summary>
          <div className="tool-content">
            {tool.blocks.map((b, i) =>
              b.type === "p" ? (
                <p key={i}>{b.text}</p>
              ) : (
                <ul key={i}>
                  {b.items.map((it, j) => (
                    <li key={j}>{it}</li>
                  ))}
                </ul>
              )
            )}
          </div>
        </details>
      )}
    </article>
  );
}

function extractYoutubeId(input) {
  if (!input) return "";
  const raw = input.trim();
  if (!raw.includes("youtu") && !raw.includes("/") && !raw.includes("?")) return raw;
  const patterns = [
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = raw.match(re);
    if (match) return match[1];
  }
  return raw;
}

export default function VideosPageClient({ videos, lang: langProp = "vi" }) {
  const lang = langProp === "en" ? "en" : "vi";
  const router = useRouter();
  const [hash, setHash] = useState("");

  useEffect(() => {
    setHash(decodeURIComponent(window.location.hash.replace(/^#/, "")));
    if (lang === "en") {
      try {
        window.localStorage.setItem("onetools-lang", "en");
      } catch (e) {}
    } else if (readSavedLang() === "en") {
      router.replace("/en/videos" + window.location.search + window.location.hash);
    }
  }, [lang, router]);

  const switchLang = (next) => {
    if (next === lang) return;
    try {
      window.localStorage.setItem("onetools-lang", next);
    } catch (e) {}
    router.push((next === "en" ? "/en/videos" : "/videos") + window.location.hash);
  };

  const t = STRINGS[lang];

  const toolItems = (videos || []).map((v) => ({
    code: v.code,
    slug: toolSlug(v),
    name: (lang === "vi" ? v.name_vi : v.name_en || "").trim(),
    desc: lang === "vi" ? v.desc_vi : v.desc_en,
    youtubeId: extractYoutubeId(v.youtube_id),
    blocks: parseToolContent(lang === "vi" ? v.content_vi : v.content_en),
  }));

  return (
    <div className="videos-root">
      {/* SEO (2026-12-06): nạp CSS qua dangerouslySetInnerHTML — viết thẳng CSS làm con của thẻ style thì server
          mã hoá dấu nháy ' thành &#x27; làm lệch nội dung khi trang render sẵn trên server (lỗi hydration). */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=JetBrains+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap');
        .videos-root {
          --bg: #292929; --bg-raised: #323232; --line: #454545;
          --text: #FFFFFF; --text-dim: #B5AA9A; --accent: #C2A47C;
          font-family: 'Inter', -apple-system, sans-serif;
          background: var(--bg); color: var(--text);
          min-height: 100vh; line-height: 1.5;
        }
        .videos-root * { box-sizing: border-box; }
        .mono { font-family: 'Inter', -apple-system, sans-serif; }
        .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }
        .videos-nav { border-bottom: 1px solid var(--line); padding: 20px 0; }
        .videos-nav a { color: var(--accent); text-decoration: none; font-family: 'Inter', -apple-system, sans-serif; font-size: 13px; }
        /* SỬA (2026-12-06): giữ lề trái/phải 24px của .container — "padding: 48px 0 32px" cũ làm tiêu đề và
           đoạn giới thiệu dính sát mép màn hình trên điện thoại. */
        .videos-header { padding: 48px 24px 32px; }
        .videos-header h1 {
          font-family: 'Oswald', sans-serif; text-transform: uppercase;
          font-size: 32px; font-weight: 700; margin: 0;
        }
        .video-grid {
          display: grid; grid-template-columns: repeat(2, 1fr); gap: 1px;
          background: var(--line); border: 1px solid var(--line); margin-bottom: 60px;
        }
        .video-card { background: var(--bg); padding: 26px 22px; position: relative; }
        .video-card-code {
          font-family: 'Oswald', sans-serif; font-size: 46px; font-weight: 700; line-height: 1;
          color: transparent; -webkit-text-stroke: 1.5px var(--accent); margin-bottom: 6px;
        }
        .video-frame {
          aspect-ratio: 16/9; background: var(--bg-raised); border: 1px solid var(--line);
          margin-bottom: 16px; position: relative; overflow: hidden;
        }
        /* Đồng bộ với trang chủ (app/LandingClient.jsx, 2026-10-19): KHÔNG blur — blur là nguyên nhân
           gây "viền mờ xung quanh khó xem". Mặc định tối hơn (brightness thấp), lướt vào sáng dần lên. */
        .video-thumb {
          position: absolute; inset: 0; width: 100%; height: 100%;
          object-fit: cover; filter: brightness(0.5); transform: scale(1.02);
          transition: filter 0.3s ease, transform 0.3s ease;
        }
        .video-card:hover .video-thumb {
          filter: brightness(0.95); transform: scale(1.05);
        }
        .video-play-btn {
          position: absolute; inset: 0; width: 100%; height: 100%;
          background: transparent; border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          z-index: 2;
        }
        /* Nền tròn đặc phía sau icon Play, khớp trang chủ — không để thumbnail "xuyên qua". */
        .video-play-circle {
          width: 56px; height: 56px; border-radius: 50%;
          background: rgba(10, 9, 8, 0.62); border: 1.5px solid var(--accent);
          display: flex; align-items: center; justify-content: center;
          transition: background 0.2s ease, transform 0.2s ease;
        }
        .video-play-btn:hover .video-play-circle {
          background: var(--accent); transform: scale(1.08);
        }
        .video-play-btn:hover .video-play-circle svg path { fill: var(--bg); }
        /* Yêu cầu user 2026-10-19: mobile phải tối mặc định giống desktop, chỉ sáng lên khi bấm vào
           play (lúc đó thumbnail bị thay bằng iframe ngay nên không cần hiệu ứng sáng riêng cho chạm). */
        .video-frame iframe { border: none; }
        .video-card h3 { font-size: 16px; margin: 0 0 8px; font-weight: 600; }
        .video-card p { font-size: 13.5px; color: var(--text-dim); margin: 0; }
        /* MỚI (2026-12-06): nút VI/EN, đoạn giới thiệu, phần "Xem chi tiết" và nút tải ở cuối trang. */
        .videos-nav-inner { display: flex; align-items: center; justify-content: space-between; }
        .videos-lang { display: flex; border: 1px solid var(--line); }
        .videos-lang button {
          background: transparent; color: var(--text-dim); border: none; cursor: pointer;
          font: 600 12px 'Inter', sans-serif; padding: 6px 10px;
        }
        .videos-lang button.on { background: var(--accent); color: var(--bg); }
        .videos-intro { color: var(--text-dim); font-size: 14.5px; max-width: 760px; margin: 14px 0 0; }
        .video-card { scroll-margin-top: 24px; }
        .tool-details { margin-top: 12px; }
        .tool-details summary {
          cursor: pointer; color: var(--accent); font-size: 13px; font-weight: 600;
          list-style: none; display: inline-block;
        }
        .tool-details summary::-webkit-details-marker { display: none; }
        .tool-details summary::after { content: " ↓"; }
        .tool-details[open] summary::after { content: " ↑"; }
        .tool-content { margin-top: 10px; font-size: 13.5px; color: var(--text); line-height: 1.6; }
        .tool-content p { color: var(--text); margin: 0 0 10px; font-size: 13.5px; }
        .tool-content ul { margin: 0 0 10px; padding-left: 18px; }
        .tool-content li { margin-bottom: 4px; }
        .videos-cta { text-align: center; margin: -28px 0 60px; }
        .videos-cta a {
          display: inline-block; background: var(--accent); color: var(--bg); text-decoration: none;
          font-weight: 600; font-size: 14px; padding: 12px 22px;
        }
        .empty-state { grid-column: 1 / -1; padding: 48px 24px; text-align: center; color: var(--text-dim); }
        @media (max-width: 720px) {
          .video-grid { grid-template-columns: 1fr; }
        }
      ` }} />
      <nav className="videos-nav">
        <div className="container videos-nav-inner">
          <Link href={t.home}>{t.back}</Link>
          <div className="videos-lang" role="group" aria-label="Language switch">
            <button className={lang === "vi" ? "on" : ""} onClick={() => switchLang("vi")}>VI</button>
            <button className={lang === "en" ? "on" : ""} onClick={() => switchLang("en")}>EN</button>
          </div>
        </div>
      </nav>
      <header className="videos-header container">
        <h1>{t.title}</h1>
        <p className="videos-intro">{t.intro}</p>
      </header>
      <div className="container">
        <div className="video-grid">
          {toolItems.length > 0 ? (
            toolItems.map((tool) => (
              <VideoCard key={tool.code} tool={tool} lang={lang} initiallyOpen={hash === tool.slug} />
            ))
          ) : (
            <p className="empty-state">{t.empty}</p>
          )}
        </div>
        <div className="videos-cta">
          <Link href={t.home + "#pricing"}>{t.cta} →</Link>
        </div>
      </div>
    </div>
  );
}
