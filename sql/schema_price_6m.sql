-- Gói 6 tháng + hiển thị giá theo tháng (2026-12-17)
-- Chạy trong Supabase SQL Editor (project onetools-license). Chia 2 phần:
--
--   PHẦN 1 — cấu trúc + giá 6 tháng: chạy TRƯỚC, an toàn với web đang chạy
--            (web cũ không đọc cột price_6m / term_months nên không thay đổi gì trên site).
--   PHẦN 2 — đổi giá 12 tháng: chạy khi push web mới lên Vercel
--            (chạy là giá trên site đổi ngay lập tức).

-- =========================== PHẦN 1 ===========================

-- Giá VNĐ cho gói 6 tháng (text, cùng kiểu "480.000" như cột price). Để trống = gói không bán 6 tháng
-- (Team/Studio chỉ bán 12 tháng).
alter table public.pricing_plans add column if not exists price_6m text;

-- Thời hạn của đơn PayOS (6 hoặc 12 tháng) — payos-webhook đọc cột này để đặt expires_at của License.
alter table public.payos_orders add column if not exists term_months integer not null default 12;
alter table public.payos_orders drop constraint if exists payos_orders_term_months_check;
alter table public.payos_orders add constraint payos_orders_term_months_check check (term_months in (6, 12));

-- Cá nhân (Pro): 6 tháng = 480.000đ (80.000đ/tháng)
update public.pricing_plans set price_6m = '480.000'
where id = '9bdd1a07-7127-4e7b-a1d2-f24d746b6e21';

-- Team / Studio: chỉ bán 12 tháng
update public.pricing_plans set price_6m = null
where id = 'c806a733-571a-43b7-86ba-7373f213e2ac';

-- =========================== PHẦN 2 ===========================
-- (bỏ dấu -- ở 2 lệnh update dưới khi sẵn sàng đổi giá trên site)

-- Cá nhân (Pro): 12 tháng = 780.000đ (65.000đ/tháng)
-- update public.pricing_plans set price = '780.000' where id = '9bdd1a07-7127-4e7b-a1d2-f24d746b6e21';

-- Team / Studio 3 máy: 12 tháng = 1.800.000đ (50.000đ/máy/tháng)
-- update public.pricing_plans set price = '1.800.000' where id = 'c806a733-571a-43b7-86ba-7373f213e2ac';

-- Kiểm tra lại
select id, name_vi, price, price_6m, price_usd, seats_vi, period_vi
from public.pricing_plans order by sort_order;
