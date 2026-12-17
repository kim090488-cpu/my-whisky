-- ────────────────────────────────────────────────
-- UGC 번역 캐시 (2026-12-17 Phase 4)
--
-- 목적: tastings/community/posts/comments 등 유저 작성 콘텐츠를 Claude Haiku로
-- 번역한 결과를 영구 캐시. 같은 원문→같은 번역이면 재호출 안 함.
--
-- 키: (entity_type, entity_id, field, target_lang, source_hash)
--   - entity_type: 'tasting' | 'community_post' | 'moment' | 'comment'
--   - entity_id:   원본 row의 uuid (string)
--   - field:       같은 row의 복수 필드 구분 (nose/palate/finish/notes/body/caption/content)
--   - target_lang: 'en' (ko는 원본이므로 저장 X)
--   - source_hash: 원문 sha-256 (수정 감지 — 소스 바뀌면 다른 hash → 새 번역)
--
-- append-only. source 수정되면 새 row가 쌓이고 조회는 (entity_id, source_hash)로.
-- 유저가 수동 translate 호출 시마다 체크하므로 자연 TTL 없음.
-- (orphan 정리는 추후 cron 혹은 수동)
-- ────────────────────────────────────────────────

create table public.ugc_translations (
  id bigint generated always as identity primary key,
  entity_type text not null,
  entity_id uuid not null,
  field text not null,
  target_lang text not null,
  source_hash text not null,
  translated_text text not null,
  created_at timestamptz not null default now(),
  -- 같은 조합이 중복 저장되지 않게 유니크 제약
  unique (entity_type, entity_id, field, target_lang, source_hash)
);

-- 조회 핫패스: (entity_type, entity_id, field, target_lang) 로 lookup 후 hash 확인
create index ugc_translations_lookup_idx
  on public.ugc_translations (entity_type, entity_id, field, target_lang, source_hash);

-- RLS
alter table public.ugc_translations enable row level security;

-- 읽기는 로그인 유저 누구나 (번역 결과는 공개 캐시로 공유)
create policy ugc_translations_select_authenticated
  on public.ugc_translations
  for select
  to authenticated
  using (true);

-- 쓰기는 service_role만 (서버 라우트가 service client로 insert).
-- authenticated/anon 직접 insert 금지 — 오염 방지.
-- (policy 생략 = 기본 deny)

-- ────────────────────────────────────────────────
-- 유저별 번역 호출 로그 — curator_usage 와 같은 패턴의 서킷브레이커 집계용
-- ────────────────────────────────────────────────

create table public.translation_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index translation_usage_created_at_idx on public.translation_usage (created_at desc);
create index translation_usage_user_created_at_idx on public.translation_usage (user_id, created_at desc);

alter table public.translation_usage enable row level security;

-- 본인 insert만 허용
create policy translation_usage_insert_self
  on public.translation_usage
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- 집계 조회는 admin만
create policy translation_usage_select_admin
  on public.translation_usage
  for select
  to authenticated
  using (public.is_admin());
