-- =====================================================================
-- OneTools — Tách lượt tải theo nguồn (2026-12-02)
-- Chạy trong Supabase SQL Editor, SAU schema_download_stats.sql + schema_attribution.sql.
-- An toàn khi chạy lại.
--
-- download_events.source:
--   'web'    = khách bấm nút "Tải về" trên trang chủ (như trước)
--   'update' = add-in tự tải bản cập nhật trong Revit (route /download ghi)
--   'link'   = trình duyệt mở thẳng link /download/... không qua nút trang chủ
--              (vd link trong mô tả YouTube, link gửi qua Zalo/email) (route /download ghi)
-- =====================================================================

-- admin_version_stats: dl_* chỉ còn đếm 'web'; thêm upd_* (cập nhật) và link_*.
-- Đổi kiểu trả về nên phải drop trước.
drop function if exists public.admin_version_stats();

create function public.admin_version_stats()
returns table (
  ver text,
  dl_total bigint, dl_7d bigint,
  upd_total bigint, upd_7d bigint,
  link_total bigint, link_7d bigint,
  devices_30d bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with v as (
    select r.version as ver from public.releases r
    union
    select s.app_version from public.license_seats s where s.app_version is not null
    union
    select d.version from public.download_events d
  )
  select
    v.ver,
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'web'),
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'web'
       and d.created_at > now() - interval '7 days'),
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'update'),
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'update'
       and d.created_at > now() - interval '7 days'),
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'link'),
    (select count(*) from public.download_events d where d.version = v.ver and d.source = 'link'
       and d.created_at > now() - interval '7 days'),
    (select count(*) from public.license_seats s
       where s.app_version = v.ver and s.last_seen_at > now() - interval '30 days')
  from v
  where public.is_admin()
  union all
  select null, 0, 0, 0, 0, 0, 0,
    (select count(*) from public.license_seats s
       where s.app_version is null and s.last_seen_at > now() - interval '30 days')
  where public.is_admin();
$$;

revoke all on function public.admin_version_stats() from public;
grant execute on function public.admin_version_stats() to authenticated;
