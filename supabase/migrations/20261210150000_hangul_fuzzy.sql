-- ─────────────────────────────────────────────────────────────────────
-- 한글 자모 분해 + pg_trgm 로 "맥캘"↔"맥켈" 같은 단일 모음 변형 매칭
--
-- pg_trgm은 UTF-8 character를 1 unit으로 봐서 "맥캘란" trigram은
-- (  맥, 맥캘, 캘란, 란  ) 식. "맥켈란"과 공통은 (  맥, 란  ) 2개뿐
-- → similarity 낮음.
--
-- 각 한글 음절을 초성+중성+종성 자모로 분해하면
-- "맥캘란" → ㅁㅐㄱㅋㅐㄹㄹㅏㄴ, "맥켈란" → ㅁㅐㄱㅋㅔㄹㄹㅏㄴ
-- 8자모 중 7개 일치 → similarity 매우 높음
-- ─────────────────────────────────────────────────────────────────────

-- 한글 유니코드 체계:
--   음절: U+AC00(가) ~ U+D7A3(힣), 총 11,172자
--   공식: codepoint = 0xAC00 + (초성 * 588) + (중성 * 28) + 종성
--     초성: 0~18 (ㄱ~ㅎ)
--     중성: 0~20 (ㅏ~ㅣ)
--     종성: 0~27 (0=없음, 1~27=ㄱ~ㅎ)
--   자모(호환 X, 정식 자모): 초성 U+1100~, 중성 U+1161~, 종성 U+11A8~
create or replace function public.hangul_decompose(s text)
returns text
language plpgsql
immutable
strict
set search_path = public
as $$
declare
  result text := '';
  i int;
  c text;
  cp int;
  rel int;
  cho int;
  jung int;
  jong int;
begin
  for i in 1..char_length(s) loop
    c := substr(s, i, 1);
    cp := ascii(c);
    if cp >= 44032 and cp <= 55203 then
      rel := cp - 44032;
      cho := rel / 588;
      jung := (rel % 588) / 28;
      jong := rel % 28;
      result := result || chr(4352 + cho);
      result := result || chr(4449 + jung);
      if jong > 0 then
        result := result || chr(4519 + jong);
      end if;
    else
      result := result || c;
    end if;
  end loop;
  return result;
end;
$$;

-- 자모 분해 trigram 인덱스
create index if not exists distilleries_name_kr_jamo_trgm_idx
  on public.distilleries using gin (hangul_decompose(coalesce(name_kr, '')) gin_trgm_ops);
create index if not exists bottlings_name_kr_jamo_trgm_idx
  on public.bottlings using gin (hangul_decompose(coalesce(name_kr, '')) gin_trgm_ops);

-- RPC 재정의: 자모 분해 similarity 추가 + threshold 완화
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
      -- 자모 분해 similarity (한글 변형 매칭)
      similarity(
        hangul_decompose(coalesce(d.name_kr, '')),
        hangul_decompose(q)
      ) as sim_jamo,
      -- 원본 similarity (영문 + 한글 정확 매칭)
      greatest(
        similarity(d.name, q),
        similarity(coalesce(d.name_kr, ''), q)
      ) as sim_raw,
      case
        when d.name ilike '%' || q || '%' then 1.0::real
        when coalesce(d.name_kr, '') ilike '%' || q || '%' then 1.0::real
        else 0.0::real
      end as substr_boost
    from public.distilleries d
    where
      d.name ilike '%' || q || '%'
      or coalesce(d.name_kr, '') ilike '%' || q || '%'
      or similarity(d.name, q) >= 0.2
      or similarity(coalesce(d.name_kr, ''), q) >= 0.2
      or similarity(
           hangul_decompose(coalesce(d.name_kr, '')),
           hangul_decompose(q)
         ) >= 0.5
  )
  select id, name, name_kr, country, region,
    (greatest(sim_raw, sim_jamo) + substr_boost) as match_score
  from scored
  where sim_raw >= 0.2 or sim_jamo >= 0.5 or substr_boost > 0
  order by match_score desc, name
  limit lim;
$$;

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
      similarity(
        hangul_decompose(coalesce(b.name_kr, '') || ' ' || coalesce(d.name_kr, '')),
        hangul_decompose(q)
      ) as sim_jamo,
      greatest(
        similarity(b.name, q),
        similarity(coalesce(b.name_kr, ''), q),
        similarity(coalesce(d.name, ''), q),
        similarity(coalesce(d.name_kr, ''), q)
      ) as sim_raw,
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
      or similarity(b.name, q) >= 0.2
      or similarity(coalesce(b.name_kr, ''), q) >= 0.2
      or similarity(coalesce(d.name, ''), q) >= 0.2
      or similarity(coalesce(d.name_kr, ''), q) >= 0.2
      or similarity(
           hangul_decompose(coalesce(b.name_kr, '') || ' ' || coalesce(d.name_kr, '')),
           hangul_decompose(q)
         ) >= 0.4
  ),
  filtered as (
    select id,
      (greatest(sim_raw, sim_jamo) + substr_boost) as score
    from matched_ids
    where sim_raw >= 0.2 or sim_jamo >= 0.4 or substr_boost > 0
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

grant execute on function public.hangul_decompose(text) to anon, authenticated;
-- 기존 grant 유지 (CREATE OR REPLACE는 권한 유지되지만 명시)
grant execute on function public.search_distilleries_fuzzy(text, int) to anon, authenticated;
grant execute on function public.search_bottlings_fuzzy(text, int) to anon, authenticated;
