-- ─────────────────────────────────────────────────────────────────────
-- 여러 선반 + 테마 지원
-- 유저가 shelf 여러 개 만들고, 각 shelf에 테마(wood/glass/modern/vintage) 선택
-- 기존 collection_items.shelf_id=null은 "기본 선반" 가상 모음
-- ─────────────────────────────────────────────────────────────────────

create type public.shelf_theme as enum ('wood', 'glass', 'modern', 'vintage');

create table public.collection_shelves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  theme public.shelf_theme not null default 'wood',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index collection_shelves_user_sort_idx
  on public.collection_shelves (user_id, sort_order, created_at);

alter table public.collection_shelves enable row level security;

-- Public read — 공유 URL(Phase 2)에서 다른 유저 선반 조회 가능
create policy "shelf: public read"
  on public.collection_shelves for select using (true);

create policy "shelf: user insert own"
  on public.collection_shelves for insert
  with check (user_id = auth.uid());

create policy "shelf: user update own"
  on public.collection_shelves for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "shelf: user delete own"
  on public.collection_shelves for delete
  using (user_id = auth.uid());

-- updated_at trigger
create or replace function public.touch_collection_shelves_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_collection_shelves_updated_at
  before update on public.collection_shelves
  for each row execute function public.touch_collection_shelves_updated_at();

-- collection_items에 shelf_id (nullable — null은 "기본 선반")
alter table public.collection_items
  add column if not exists shelf_id uuid references public.collection_shelves(id) on delete set null;

create index if not exists collection_items_shelf_idx
  on public.collection_items (shelf_id) where shelf_id is not null;

create index if not exists collection_items_user_shelf_idx
  on public.collection_items (user_id, shelf_id);
