-- Gói 6 tháng cho thanh toán quốc tế (Paddle) — 2026-12-17
-- Chạy trong Supabase SQL Editor (project onetools-license) SAU KHI đã deploy paddle-webhook mới
-- (có Price 6 tháng trong PRICE_MAP), để khách mua 6 tháng qua Paddle được cấp đúng License.

alter table public.pricing_plans add column if not exists paddle_price_id_6m text;
alter table public.pricing_plans add column if not exists price_usd_6m text;

-- Cá nhân (Pro): 6 tháng = $24 (Price live tạo trên Paddle Dashboard)
update public.pricing_plans
set paddle_price_id_6m = 'pri_01ma13n37w0fcwq6s4xrpjh6xj', price_usd_6m = '24'
where id = '9bdd1a07-7127-4e7b-a1d2-f24d746b6e21';

-- Team / Studio: chỉ bán 12 tháng ($98)
update public.pricing_plans
set paddle_price_id_6m = null, price_usd_6m = null
where id = 'c806a733-571a-43b7-86ba-7373f213e2ac';

select id, name_en, price_usd, price_usd_6m, paddle_price_id, paddle_price_id_6m
from public.pricing_plans order by sort_order;
