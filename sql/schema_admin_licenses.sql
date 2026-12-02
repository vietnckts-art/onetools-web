-- =====================================================================
-- OneTools — Tab "Key còn hạn" trong /admin (2026-12-02)
-- Chạy trong Supabase SQL Editor. An toàn khi chạy lại.
--
-- Bảng licenses có RLS chỉ cho chủ key đọc key của mình, nên trang admin đọc qua hàm này
-- (security definer, chỉ trả dữ liệu khi người gọi là admin - profiles.is_admin).
-- "Còn hạn" = đúng điều kiện Edge Function activate-seat: status active/trial và expires_at > now().
-- Nhóm (CDC / ONE / Khách hàng) do trang admin chia theo owner_name, giống view licenses_cdc / licenses_one.
-- =====================================================================

drop function if exists public.admin_active_licenses();

create function public.admin_active_licenses()
returns table (
  id text,
  license_key text,
  license_type text,
  status text,
  owner_name text,
  email text,
  expires_at timestamptz,
  max_seats int,
  seats_used bigint,
  last_seen_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    l.id::text,
    l.license_key::text,
    l.license_type::text,
    l.status::text,
    l.owner_name::text,
    coalesce(u.email::text, l.email::text),
    l.expires_at::timestamptz,
    l.max_seats::int,
    (select count(*) from public.license_seats s where s.license_id = l.id),
    (select max(s.last_seen_at) from public.license_seats s where s.license_id = l.id),
    l.created_at::timestamptz
  from public.licenses l
  left join auth.users u on u.id = l.owner_user_id
  where public.is_admin()
    and l.status in ('active', 'trial')
    and l.expires_at > now()
  order by l.expires_at;
$$;

revoke all on function public.admin_active_licenses() from public;
grant execute on function public.admin_active_licenses() to authenticated;
