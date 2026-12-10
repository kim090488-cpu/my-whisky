-- ─────────────────────────────────────────────────────────────────────
-- 선반 공개/비공개 + 익명 조회 지원
-- shelf.is_public = true면 그 안의 collection_items도 익명 조회 가능
-- (기본 선반 shelf_id=null은 여전히 본인만 — intentional)
-- ─────────────────────────────────────────────────────────────────────

alter table public.collection_shelves
  add column if not exists is_public boolean not null default true;

create index if not exists collection_shelves_public_user_idx
  on public.collection_shelves (user_id, is_public) where is_public = true;

-- 공개 shelf의 아이템 익명 조회 허용
drop policy if exists "collection read via public shelf" on public.collection_items;
create policy "collection read via public shelf"
  on public.collection_items for select
  using (
    shelf_id is not null and
    exists (
      select 1 from public.collection_shelves s
      where s.id = collection_items.shelf_id
        and s.is_public = true
    )
  );
