-- OneTools — Đổi chữ trên thẻ giá (2026-12-28). CHỈ chạy SAU KHI web mới đã lên: web cũ gộp mọi chữ số trong seats_vi
-- để chia giá, đổi chữ trước sẽ làm giá hiện sai.
begin;
update public.pricing_plans set seats_vi = '1 người · 2 máy', seats_en = '1 user · 2 computers'
 where id = '9bdd1a07-7127-4e7b-a1d2-f24d746b6e21';
update public.pricing_plans set seats_vi = '3 người · mỗi người 2 máy', seats_en = '3 users · 2 computers each'
 where id = 'c806a733-571a-43b7-86ba-7373f213e2ac';
commit;
select name_vi, seats_vi, seats_en, price from public.pricing_plans order by sort_order;
