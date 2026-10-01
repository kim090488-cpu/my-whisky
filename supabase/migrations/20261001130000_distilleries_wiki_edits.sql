-- ────────────────────────────────────────────────────────────────────
-- distilleries 를 위키식 수정 가능하도록 완화 + 수정 이력 트리거
--   bottlings 쪽 (20260704120200, 20260704120300) 과 동일한 패턴
--   누구나 수정 가능하되 before 스냅샷을 남겨 추적
-- ────────────────────────────────────────────────────────────────────

-- UPDATE 정책: 작성자 본인만 → 로그인 + 미정지 사용자 누구나
drop policy if exists "distilleries update own" on public.distilleries;
drop policy if exists "distilleries update creator" on public.distilleries;

create policy "distilleries update authed not suspended"
  on public.distilleries for update
  using (auth.uid() is not null and not public.is_user_suspended())
  with check (auth.uid() is not null and not public.is_user_suspended());

-- 수정 이력 테이블
create table if not exists public.distillery_edits (
  id            uuid primary key default gen_random_uuid(),
  distillery_id uuid not null references public.distilleries(id) on delete cascade,
  edited_by     uuid references auth.users(id) on delete set null,
  edited_at     timestamptz not null default now(),
  before        jsonb not null
);

create index if not exists distillery_edits_distillery_idx
  on public.distillery_edits (distillery_id, edited_at desc);

alter table public.distillery_edits enable row level security;

drop policy if exists "distillery_edits read all" on public.distillery_edits;
create policy "distillery_edits read all" on public.distillery_edits
  for select using (true);
-- insert/update/delete 는 트리거 security definer 로만

create or replace function public.log_distillery_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    old.name is distinct from new.name
    or old.name_kr is distinct from new.name_kr
    or old.country is distinct from new.country
    or old.region is distinct from new.region
    or old.status is distinct from new.status
    or old.founded_year is distinct from new.founded_year
    or old.closed_year is distinct from new.closed_year
    or old.website is distinct from new.website
    or old.description is distinct from new.description
  ) then
    insert into public.distillery_edits (distillery_id, edited_by, before)
    values (old.id, auth.uid(), to_jsonb(old));
  end if;
  return new;
end;
$$;

drop trigger if exists distilleries_log_edit on public.distilleries;
create trigger distilleries_log_edit
  before update on public.distilleries
  for each row execute function public.log_distillery_edit();
