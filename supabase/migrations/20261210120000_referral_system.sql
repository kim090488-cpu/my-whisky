-- ────────────────────────────────────────────────
-- Referral system (2026-12-10)
--
-- 목적: 유저가 친구를 초대하는 바이럴 루프.
--   - 각 profile에 6-char 유니크 referral_code 자동 발급
--   - 신규 가입자가 ?ref=CODE로 접근 시 referred_by 기록
--   - /me에서 코드 공유 + 추천 수 표시
--
-- 보상은 Phase 2 (지금은 추적만). AI 큐레이터 보너스 등은 나중에.
-- ────────────────────────────────────────────────

alter table public.profiles
  add column if not exists referral_code text unique,
  add column if not exists referred_by uuid references public.profiles(id) on delete set null;

create index if not exists profiles_referral_code_idx on public.profiles (referral_code);
create index if not exists profiles_referred_by_idx on public.profiles (referred_by);

-- ── 6-char random code generator ──
-- 대소문자 혼동 피하려고 I,O,0,1 제외
create or replace function public._generate_referral_code()
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  attempts int := 0;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    -- 유니크성 체크
    perform 1 from public.profiles where referral_code = code limit 1;
    if not found then
      return code;
    end if;
    attempts := attempts + 1;
    if attempts > 20 then
      raise exception 'referral code generation failed after 20 attempts';
    end if;
  end loop;
end;
$$;

-- ── 신규 profile insert 시 referral_code 자동 발급 트리거 ──
create or replace function public._profiles_set_referral_code()
returns trigger
language plpgsql
as $$
begin
  if NEW.referral_code is null then
    NEW.referral_code := public._generate_referral_code();
  end if;
  return NEW;
end;
$$;

drop trigger if exists profiles_set_referral_code on public.profiles;
create trigger profiles_set_referral_code
  before insert on public.profiles
  for each row
  execute function public._profiles_set_referral_code();

-- ── 기존 profiles backfill ──
update public.profiles
set referral_code = public._generate_referral_code()
where referral_code is null;

-- ── handle_new_user 트리거 확장: 가입 시 메타데이터의 ref_code로 referred_by 설정 ──
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_ref_code text;
  v_referrer_id uuid;
begin
  v_ref_code := upper(trim(coalesce(new.raw_user_meta_data->>'referral_code', '')));

  if v_ref_code <> '' then
    select id into v_referrer_id
    from public.profiles
    where referral_code = v_ref_code
    limit 1;
    -- 자기 자신 참조 방지 (ID가 같을 리 없지만 안전)
    if v_referrer_id = new.id then
      v_referrer_id := null;
    end if;
  end if;

  insert into public.profiles (id, username, display_name, referred_by)
  values (
    new.id,
    'user_' || substr(new.id::text, 1, 8),
    coalesce(new.raw_user_meta_data->>'display_name', null),
    v_referrer_id
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ── RLS: referred_by는 본인만 수정 가능, referral_code는 서버만 ──
-- (기존 profiles RLS 유지 — 이미 본인 UPDATE 정책 있음)

-- 참고: referred_by setting은 signUp server action에서 처리.
-- client에서 직접 referred_by를 UPDATE할 수는 있지만 신뢰할 수 없는 값은 아니라
-- 추가 보호 필요 시 트리거로 "한 번만 set 가능" 제약 걸 수 있음.
create or replace function public._profiles_referred_by_immutable()
returns trigger
language plpgsql
as $$
begin
  -- referred_by가 이미 설정되어 있으면 변경 금지
  if OLD.referred_by is not null and NEW.referred_by is distinct from OLD.referred_by then
    raise exception 'referred_by cannot be changed once set' using errcode = '42501';
  end if;
  -- 자기 자신을 추천인으로 설정 금지
  if NEW.referred_by is not null and NEW.referred_by = NEW.id then
    raise exception 'cannot refer yourself' using errcode = '42501';
  end if;
  return NEW;
end;
$$;

drop trigger if exists profiles_referred_by_immutable on public.profiles;
create trigger profiles_referred_by_immutable
  before update on public.profiles
  for each row
  execute function public._profiles_referred_by_immutable();
