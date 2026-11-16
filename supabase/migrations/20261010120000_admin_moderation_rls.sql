-- ────────────────────────────────────────────────
-- Admin moderation RLS (2026-10-10)
--   모바일 admin 화면 추가에 맞춰 UPDATE RLS에 is_admin() 허용.
--   기존:  tastings / tasting_comments / profiles UPDATE 는 "본인만" 이라
--          admin 이 anon-key client 로 hide / suspend 하면 RLS 에 막힘.
--          (service_role 로 쓰지 않는 한 웹 server action 조차 실패)
--   변경:  "본인 or admin" 으로 완화 + user_id/created_by 변조 방지 트리거.
-- ────────────────────────────────────────────────

-- ── tastings UPDATE ──
drop policy if exists "tastings update self" on public.tastings;
create policy "tastings update self or admin"
  on public.tastings for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- user_id 변조 방지 (admin 이 다른 사람 노트의 user_id 를 바꿔치는 사고 차단)
create or replace function public.preserve_tasting_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;  -- service_role 통과
  end if;
  if new.user_id is distinct from old.user_id then
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists tastings_preserve_owner on public.tastings;
create trigger tastings_preserve_owner
  before update on public.tastings
  for each row execute function public.preserve_tasting_owner();

-- ── tasting_comments UPDATE ──
drop policy if exists "tasting_comments update own" on public.tasting_comments;
create policy "tasting_comments update own or admin"
  on public.tasting_comments for update
  using (
    (auth.uid() = user_id and not public.is_user_suspended())
    or public.is_admin()
  )
  with check (
    (auth.uid() = user_id and not public.is_user_suspended())
    or public.is_admin()
  );

create or replace function public.preserve_tasting_comment_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists tasting_comments_preserve_owner on public.tasting_comments;
create trigger tasting_comments_preserve_owner
  before update on public.tasting_comments
  for each row execute function public.preserve_tasting_comment_owner();

-- ── profiles UPDATE ──
--   admin 은 suspended_at / suspended_until / suspension_reason 수정이 목적.
--   is_admin 자체는 prevent_self_admin_promotion 트리거가 이미 보호.
--   id 는 PK 라 변경 불가. username/display_name 등은 admin 재량에 둠.
drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self or admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());
