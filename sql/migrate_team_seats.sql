-- =====================================================================
-- OneTools — Chuyển dữ liệu đang có sang mô hình mới (2026-12-28)
-- Chạy SAU sql/schema_team_seats.sql. Chạy lại không gây trùng.
-- =====================================================================
begin;

-- 1) Mọi key Pro đang có: 1 máy -> 2 máy.
update public.licenses set max_seats = 2
 where license_type = 'pro' and coalesce(max_seats, 1) < 2;

-- 2) Khách đã mua Team qua PayOS (đơn 1796726004630): giữ nguyên 3 máy đang chạy ở suất 1, thêm 2 suất trống.
select public.convert_license_to_team('0FBC-199D-0C46-71DD');

-- 3) Key Business của công ty (ONE_Company): chuyển tương tự.
select public.convert_license_to_team('E486-10EE-ADEA-24E7');

commit;

-- Kiểm tra: Pro toàn bộ 2 máy; Business 6 dòng (mỗi nhóm: suất 1 = 3 máy, suất 2 và 3 = 2 máy).
select license_type, team_id, team_slot, max_seats, count(*)
  from public.licenses where license_type in ('pro', 'business')
 group by 1, 2, 3, 4 order by 1, 2, 3;
