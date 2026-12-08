-- ────────────────────────────────────────────────
-- profiles.last_seen_at (2026-12-08)
--
-- 목적: 관리자 대시보드에 DAU(오늘 접속자) 집계.
-- middleware에서 로그인 유저의 요청마다 10분 TTL로 UPDATE.
-- ────────────────────────────────────────────────

alter table public.profiles
  add column if not exists last_seen_at timestamptz;

create index if not exists profiles_last_seen_at_idx
  on public.profiles (last_seen_at desc);

-- RLS: UPDATE 정책에 last_seen_at 포함되지 않아도 괜찮음 — 본인 UPDATE 정책이
-- 이미 profiles에 있음. 추가 정책 불필요.
