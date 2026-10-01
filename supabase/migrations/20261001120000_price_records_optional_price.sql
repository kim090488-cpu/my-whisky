-- ────────────────────────────────────────────────
-- price_records 확장: 판매처만 알고 가격 모를 때도 저장 허용
--   바코드 스캔 → 새 위스키 등록 폼에서 "어디서 샀는지"만 기록하는 플로우 지원.
--   이렇게 쌓인 place 값은 다른 사용자 등록 시 자동완성 소스로 재활용.
--   place 또는 price 중 최소 하나는 있어야 유의미.
-- ────────────────────────────────────────────────

alter table public.price_records
  alter column price drop not null;

-- 기존 inline check(price > 0)의 자동 생성 제약명을 안전하게 제거 후 재생성
alter table public.price_records
  drop constraint if exists price_records_price_check;

alter table public.price_records
  add constraint price_records_price_check check (price is null or price > 0);

alter table public.price_records
  add constraint price_records_place_or_price_present
  check (place is not null or price is not null);
