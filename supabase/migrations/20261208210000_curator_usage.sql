-- ────────────────────────────────────────────────
-- AI 큐레이터 사용량 로그 (2026-12-08 서킷브레이커용)
--
-- 목적: Claude Haiku 호출 비용 통제.
--   - 전역 일일 한도: 커뮤니티 전체가 N건/일
--   - 유저별 일일 한도: 유저 M건/일
--   - 환경 변수(CURATOR_DAILY_GLOBAL / CURATOR_DAILY_USER)로 조정
--
-- append-only log. 매 Claude 호출 성공·실패 상관없이 1 row insert.
-- 지난 24h window 집계로 서킷브레이커 판정.
-- ────────────────────────────────────────────────

create table public.curator_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index curator_usage_created_at_idx on public.curator_usage (created_at desc);
create index curator_usage_user_created_at_idx on public.curator_usage (user_id, created_at desc);

-- RLS
alter table public.curator_usage enable row level security;

-- 본인 insert만 허용 (서버는 anon-key + auth header로 호출)
create policy curator_usage_insert_self
  on public.curator_usage
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- 집계 조회는 is_admin()만. 유저는 자기 사용량 조회도 불필요 (서버에서만 체크)
create policy curator_usage_select_admin
  on public.curator_usage
  for select
  to authenticated
  using (public.is_admin());

-- 자동 정리: 30일 이상 지난 row 삭제 (수동 실행 혹은 pg_cron)
-- 예: delete from public.curator_usage where created_at < now() - interval '30 days';
