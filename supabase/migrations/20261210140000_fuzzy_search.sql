-- ─────────────────────────────────────────────────────────────────────
-- 오타·음역 변형에도 매칭되는 fuzzy search
-- "맥캘란" / "맥켈란" / "맥칼란" / "매캘런" 같은 한글 음역 변형을
-- pg_trgm trigram 유사도로 커버. 기존 ilike substring 매칭은 유지.
-- ─────────────────────────────────────────────────────────────────────

create extension if not exists pg_trgm;

-- Trigram GIN 인덱스 (increase ilike/similarity 성능)
create index if not exists distilleries_name_trgm_idx
  on public.distilleries using gin (name gin_trgm_ops);
create index if not exists distilleries_name_kr_trgm_idx
  on public.distilleries using gin (name_kr gin_trgm_ops);
create index if not exists bottlings_name_trgm_idx
  on public.bottlings using gin (name gin_trgm_ops);
create index if not exists bottlings_name_kr_trgm_idx
  on public.bottlings using gin (name_kr gin_trgm_ops);

-- 증류소 fuzzy 검색
-- substring 완전 매칭엔 +1.0 부스트. trigram 유사도 >= 0.2 임계.
create or replace function public.search_distilleries_fuzzy(
  q text,
  lim int default 6
)
returns table (
  id uuid,
  name text,
  name_kr text,
  country whisky_country,
  region text,
  match_score real
)
language sql
stable
security invoker
set search_path = public
as $$
  with scored as (
    select
      d.id,
      d.name,
      d.name_kr,
      d.country,
      d.region,
      greatest(
        similarity(d.name, q),
        similarity(coalesce(d.name_kr, ''), q)
      ) as sim,
      case
        when d.name ilike '%' || q || '%' then 1.0::real
        when coalesce(d.name_kr, '') ilike '%' || q || '%' then 1.0::real
        else 0.0::real
      end as substr_boost
    from public.distilleries d
    where
      d.name ilike '%' || q || '%'
      or coalesce(d.name_kr, '') ilike '%' || q || '%'
      or d.name % q
      or coalesce(d.name_kr, '') % q
  )
  select id, name, name_kr, country, region, (sim + substr_boost) as match_score
  from scored
  where sim >= 0.2 or substr_boost > 0
  order by match_score desc, name
  limit lim;
$$;

grant execute on function public.search_distilleries_fuzzy(text, int) to anon, authenticated;

-- 보틀링 fuzzy 검색
-- 2단계: bottlings+distilleries trigram으로 id 좁히기 → view join
-- (view bottling_card_stats 전체 스캔 회피)
create or replace function public.search_bottlings_fuzzy(
  q text,
  lim int default 6
)
returns table (
  id uuid,
  name text,
  name_kr text,
  age_years int,
  abv numeric,
  distillery_name text,
  distillery_name_kr text,
  country whisky_country,
  region text,
  avg_score numeric,
  tasting_count int,
  match_score real
)
language sql
stable
security invoker
set search_path = public
as $$
  with matched_ids as (
    select
      b.id,
      greatest(
        similarity(b.name, q),
        similarity(coalesce(b.name_kr, ''), q),
        similarity(coalesce(d.name, ''), q),
        similarity(coalesce(d.name_kr, ''), q)
      ) as sim,
      case
        when b.name ilike '%' || q || '%' then 1.0::real
        when coalesce(b.name_kr, '') ilike '%' || q || '%' then 1.0::real
        when coalesce(d.name, '') ilike '%' || q || '%' then 1.0::real
        when coalesce(d.name_kr, '') ilike '%' || q || '%' then 1.0::real
        else 0.0::real
      end as substr_boost
    from public.bottlings b
    left join public.distilleries d on d.id = b.distillery_id
    where
      b.name ilike '%' || q || '%'
      or coalesce(b.name_kr, '') ilike '%' || q || '%'
      or coalesce(d.name, '') ilike '%' || q || '%'
      or coalesce(d.name_kr, '') ilike '%' || q || '%'
      or b.name % q
      or coalesce(b.name_kr, '') % q
      or coalesce(d.name, '') % q
      or coalesce(d.name_kr, '') % q
  ),
  filtered as (
    select id, (sim + substr_boost) as score
    from matched_ids
    where sim >= 0.2 or substr_boost > 0
    order by score desc
    limit lim
  )
  select
    bcs.id,
    bcs.name,
    bcs.name_kr,
    bcs.age_years,
    bcs.abv,
    bcs.distillery_name,
    bcs.distillery_name_kr,
    bcs.country,
    bcs.region,
    bcs.avg_score,
    bcs.tasting_count,
    f.score as match_score
  from filtered f
  join public.bottling_card_stats bcs on bcs.id = f.id
  order by f.score desc, bcs.tasting_count desc nulls last, bcs.name;
$$;

grant execute on function public.search_bottlings_fuzzy(text, int) to anon, authenticated;
