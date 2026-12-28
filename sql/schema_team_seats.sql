-- =====================================================================
-- OneTools — Pro 1 người / 2 máy + Team quản lý theo NGƯỜI (2026-12-28)
-- Chạy trong Supabase SQL Editor TRƯỚC khi deploy các Edge Function. An toàn khi chạy lại.
--
-- Mô hình: 1 gói Team = 1 dòng `teams` + N dòng `licenses` (mỗi dòng = 1 SUẤT = 1 người, 2 máy).
--   - Suất 1 mặc định gán cho người mua. Suất trống có owner_user_id = null, email = null
--     (email null nên trigger trg_notify_new_license không gửi email License rời cho từng suất).
--   - teams.buyer_user_id = người mua = người duy nhất được quản lý thành viên, kể cả khi đã nhường suất 1.
-- File này chỉ THÊM bảng/cột/hàm. Phần đổi dữ liệu đang có nằm ở sql/migrate_team_seats.sql.
-- =====================================================================

begin;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists teams_buyer_idx on public.teams (buyer_user_id);

alter table public.licenses add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.licenses add column if not exists team_slot smallint;

create unique index if not exists licenses_team_slot_key
  on public.licenses (team_id, team_slot) where team_id is not null;
-- Một tài khoản chỉ giữ được 1 suất trong cùng một nhóm.
create unique index if not exists licenses_team_owner_key
  on public.licenses (team_id, owner_user_id) where team_id is not null and owner_user_id is not null;

create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  license_id uuid not null references public.licenses(id) on delete cascade,
  email text not null,              -- luôn lưu chữ thường
  token_hash text not null unique,  -- SHA-256 của mã trong link mời; KHÔNG lưu mã gốc
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index if not exists team_invites_team_idx on public.team_invites (team_id, created_at desc);
create index if not exists team_invites_license_idx on public.team_invites (license_id);

-- Mỗi đơn hàng Team đã xử lý = 1 dòng (mua mới hoặc gia hạn). Đây là chốt chống cấp/gia hạn trùng khi webhook gửi lại.
create table if not exists public.team_orders (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  payos_order_code bigint unique,
  paddle_transaction_id text unique,
  license_key text not null,        -- key suất 1 tại thời điểm xử lý đơn
  renewed boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists team_orders_team_idx on public.team_orders (team_id);

-- Bật RLS, KHÔNG có policy: trình duyệt không đọc/ghi thẳng được, chỉ Edge Function (service role).
alter table public.teams enable row level security;
alter table public.team_invites enable row level security;
alter table public.team_orders enable row level security;

-- ---------------------------------------------------------------------
-- Tạo trọn gói Team trong 1 transaction, trả về key của suất 1.
-- Webhook gửi lại cùng một đơn -> trả lại key cũ, không cấp thêm.
--
-- GIA HẠN: người mua đang có nhóm đã hết hạn hoặc còn <= 60 ngày -> KHÔNG tạo nhóm mới mà cộng thời hạn vào chính nhóm đó,
-- nên thành viên, key và máy đã kích hoạt giữ nguyên. Hạn mới tính từ ngày hết hạn cũ (không mất ngày còn lại).
-- Nhóm còn > 60 ngày -> coi là mua thêm 1 nhóm nữa.
-- ---------------------------------------------------------------------
create or replace function public.create_team_licenses(
  p_user_id uuid,
  p_email text,
  p_expires_at timestamptz,
  p_payos_order_code bigint default null,
  p_paddle_transaction_id text default null,
  p_people int default 3,
  p_owner_name text default 'PAY'
) returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_team uuid;
  v_key text;
  v_first text;
  v_old_exp timestamptz;
  v_new_exp timestamptz;
begin
  if p_user_id is null or p_people < 1 then
    raise exception 'create_team_licenses: thiếu người mua hoặc số người không hợp lệ';
  end if;

  if p_payos_order_code is not null then
    perform pg_advisory_xact_lock(hashtext('team-payos-' || p_payos_order_code::text));
    select license_key into v_first from team_orders where payos_order_code = p_payos_order_code;
    if v_first is null then
      select license_key into v_first from licenses where payos_order_code = p_payos_order_code;
    end if;
  elsif p_paddle_transaction_id is not null then
    perform pg_advisory_xact_lock(hashtext('team-paddle-' || p_paddle_transaction_id));
    select license_key into v_first from team_orders where paddle_transaction_id = p_paddle_transaction_id;
    if v_first is null then
      select license_key into v_first from licenses where paddle_transaction_id = p_paddle_transaction_id;
    end if;
  end if;
  if v_first is not null then return v_first; end if;

  -- Gia hạn: chọn nhóm có ngày hết hạn gần hôm nay nhất.
  perform pg_advisory_xact_lock(hashtext('team-buyer-' || p_user_id::text));
  select t.id, l.license_key, l.expires_at into v_team, v_first, v_old_exp
    from teams t join licenses l on l.team_id = t.id and l.team_slot = 1
   where t.buyer_user_id = p_user_id
     and l.status in ('active', 'expired')
     and l.expires_at <= now() + interval '60 days'
     and (select count(*) from licenses x where x.team_id = t.id) = p_people
   order by abs(extract(epoch from l.expires_at - now()))
   limit 1;
  if v_team is not null then
    v_new_exp := greatest(v_old_exp, now()) + (p_expires_at - now());
    update licenses set expires_at = v_new_exp, status = 'active' where team_id = v_team;
    insert into team_orders (team_id, payos_order_code, paddle_transaction_id, license_key, renewed, expires_at)
    values (v_team, p_payos_order_code, p_paddle_transaction_id, v_first, true, v_new_exp);
    return v_first;
  end if;

  insert into teams (buyer_user_id) values (p_user_id) returning id into v_team;

  for i in 1..p_people loop
    v_key := generate_license_key();
    insert into licenses (license_key, email, status, license_type, max_seats, expires_at,
                          owner_user_id, payos_order_code, paddle_transaction_id, owner_name, team_id, team_slot)
    values (v_key,
            case when i = 1 then p_email end,
            'active', 'business', 2, p_expires_at,
            case when i = 1 then p_user_id end,
            case when i = 1 then p_payos_order_code end,
            case when i = 1 then p_paddle_transaction_id end,
            p_owner_name, v_team, i);
    if i = 1 then v_first := v_key; end if;
  end loop;
  insert into team_orders (team_id, payos_order_code, paddle_transaction_id, license_key, expires_at)
  values (v_team, p_payos_order_code, p_paddle_transaction_id, v_first, p_expires_at);
  return v_first;
end $$;

-- ---------------------------------------------------------------------
-- Gỡ người khỏi suất: xoá máy đã kích hoạt + ĐỔI KEY (người cũ còn giữ key trong email).
-- ---------------------------------------------------------------------
create or replace function public.team_release_slot(p_license_id uuid)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
begin
  update licenses
     set owner_user_id = null, email = null, device_hwid = null, device_bound_at = null,
         max_seats = 2, license_key = generate_license_key()
   where id = p_license_id and team_id is not null;
  if not found then raise exception 'team_release_slot: không phải suất Team'; end if;
  delete from license_seats where license_id = p_license_id;
end $$;

-- ---------------------------------------------------------------------
-- Chuyển 1 key Business kiểu cũ (nhiều máy chung 1 tài khoản) thành gói Team theo người.
-- Key cũ thành suất 1, GIỮ NGUYÊN chủ, key, hạn và số máy đang có -> không máy nào bị ngắt.
-- ---------------------------------------------------------------------
create or replace function public.convert_license_to_team(p_license_key text, p_people int default 3)
returns uuid
language plpgsql security definer set search_path = public, extensions
as $$
declare
  l licenses%rowtype;
  v_team uuid;
begin
  select * into l from licenses where license_key = p_license_key for update;
  if not found then raise exception 'Không có key %', p_license_key; end if;
  if l.team_id is not null then return l.team_id; end if;
  if l.license_type <> 'business' or l.owner_user_id is null then
    raise exception 'Key % không phải Business hoặc chưa có chủ', p_license_key;
  end if;

  insert into teams (buyer_user_id) values (l.owner_user_id) returning id into v_team;
  update licenses set team_id = v_team, team_slot = 1, max_seats = greatest(max_seats, 2) where id = l.id;
  for i in 2..p_people loop
    insert into licenses (license_key, email, status, license_type, max_seats, expires_at, owner_name, team_id, team_slot)
    values (generate_license_key(), null, l.status, 'business', 2, l.expires_at, l.owner_name, v_team, i);
  end loop;
  return v_team;
end $$;

-- 3 hàm trên chỉ dành cho server (Edge Function / SQL Editor), không gọi được từ trình duyệt.
revoke all on function public.create_team_licenses(uuid, text, timestamptz, bigint, text, int, text) from public, anon, authenticated;
revoke all on function public.team_release_slot(uuid) from public, anon, authenticated;
revoke all on function public.convert_license_to_team(text, int) from public, anon, authenticated;
grant execute on function public.create_team_licenses(uuid, text, timestamptz, bigint, text, int, text) to service_role;
grant execute on function public.team_release_slot(uuid) to service_role;

-- ---------------------------------------------------------------------
-- Key Pro mới luôn được ít nhất 2 máy (kể cả key cấp tay bằng SQL quên ghi max_seats).
-- ---------------------------------------------------------------------
create or replace function public.pro_min_two_seats() returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.license_type = 'pro' and coalesce(new.max_seats, 1) < 2 then new.max_seats := 2; end if;
  return new;
end $$;
drop trigger if exists trg_pro_min_two_seats on public.licenses;
create trigger trg_pro_min_two_seats before insert on public.licenses
  for each row execute function public.pro_min_two_seats();

commit;

notify pgrst, 'reload schema';
