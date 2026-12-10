-- =====================================================================
-- OneTools — Thông báo gửi tới add-in (khuyến mại, tin mới, cảnh báo) — 2026-12-10
-- Chạy file này trong Supabase SQL Editor (project onetools-license). An toàn, chỉ thêm mới.
--
-- Cách hoạt động:
--   - Admin soạn thông báo ở /admin → tab "Thông báo" (ghi thẳng vào bảng announcements, chỉ admin).
--   - Add-in KHÔNG đọc bảng trực tiếp: gọi Edge Function "get-announcements" (service role) — function lọc
--     theo đối tượng / kênh / phiên bản / thời gian rồi trả về đúng các thông báo cho máy đó.
--   - Add-in báo lại "đã hiện / đã bấm / đã tắt" qua cùng function (bảng announcement_events) để đo hiệu quả.
-- =====================================================================

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'news' check (kind in ('promo', 'news', 'warning')),  -- Khuyến mại / Tin mới / Cảnh báo
  title_vi text not null,
  title_en text not null,
  body_vi text not null default '',
  body_en text not null default '',
  link_url text,                 -- nút trong thông báo mở link này (để trống = không có nút)
  button_vi text,                -- chữ trên nút, vd "Xem ưu đãi"
  button_en text,
  -- Đối tượng: 'all' hoặc tập con của 'guest' (chưa đăng nhập), 'trial', 'free' (hết hạn), 'pro' (trả phí)
  audience text[] not null default array['all'],
  channel text not null default 'web' check (channel in ('all', 'web', 'store')),  -- mặc định chỉ bản web
  min_version text,              -- vd '1.4.2' — để trống = không giới hạn
  max_version text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,           -- để trống = không hết hạn
  show_toast boolean not null default true,   -- true: hiện hộp nhỏ góc dưới-phải 1 lần + chấm đỏ; false: chỉ chấm đỏ
  priority int not null default 0,            -- số lớn hiện trước
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

-- Chỉ admin đọc/ghi trực tiếp. Add-in lấy qua Edge Function (service role) nên KHÔNG cần policy đọc công khai.
drop policy if exists "Admin manage announcements" on public.announcements;
create policy "Admin manage announcements"
  on public.announcements for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- Sự kiện: hiện / bấm nút / tắt ----------
create table if not exists public.announcement_events (
  id bigserial primary key,
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  event text not null check (event in ('shown', 'clicked', 'dismissed')),
  hwid text,
  app_version text,
  channel text,
  audience text,
  created_at timestamptz not null default now()
);

create index if not exists announcement_events_ann_idx on public.announcement_events (announcement_id, event);

alter table public.announcement_events enable row level security;

drop policy if exists "Admin read announcement events" on public.announcement_events;
create policy "Admin read announcement events"
  on public.announcement_events for select
  using (public.is_admin());

-- ---------- Thống kê cho tab admin: số MÁY (đếm hwid khác nhau) đã thấy / đã bấm / đã tắt ----------
create or replace function public.announcement_stats()
returns table (announcement_id uuid, shown bigint, clicked bigint, dismissed bigint)
language sql
security definer
set search_path = public
as $$
  select e.announcement_id,
         count(distinct e.hwid) filter (where e.event = 'shown'),
         count(distinct e.hwid) filter (where e.event = 'clicked'),
         count(distinct e.hwid) filter (where e.event = 'dismissed')
  from public.announcement_events e
  where public.is_admin()
  group by e.announcement_id;
$$;

grant execute on function public.announcement_stats() to authenticated;

-- =====================================================================
-- Xong — deploy Edge Function: supabase functions deploy get-announcements
-- rồi vào /admin → tab "Thông báo".
-- =====================================================================
