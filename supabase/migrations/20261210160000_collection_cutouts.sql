-- ─────────────────────────────────────────────────────────────────────
-- 내 선반장 — 유저가 찍은 "배경 제거된 보틀 사진"으로 꾸미기
-- collection_items.cutout_url 저장 (storage path)
-- 새 버킷 collection-cutouts (public read, 본인 폴더만 쓰기)
-- ─────────────────────────────────────────────────────────────────────

alter table public.collection_items
  add column if not exists cutout_url text;

-- Storage bucket
insert into storage.buckets (id, name, public)
  values ('collection-cutouts', 'collection-cutouts', true)
  on conflict (id) do nothing;

-- RLS: public select, 본인 폴더만 insert/update/delete
-- 경로 convention: {user_id}/{uuid}.png

drop policy if exists "collection-cutouts: public read" on storage.objects;
create policy "collection-cutouts: public read"
  on storage.objects for select
  using (bucket_id = 'collection-cutouts');

drop policy if exists "collection-cutouts: user write" on storage.objects;
create policy "collection-cutouts: user write"
  on storage.objects for insert
  with check (
    bucket_id = 'collection-cutouts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "collection-cutouts: user update" on storage.objects;
create policy "collection-cutouts: user update"
  on storage.objects for update
  using (
    bucket_id = 'collection-cutouts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "collection-cutouts: user delete" on storage.objects;
create policy "collection-cutouts: user delete"
  on storage.objects for delete
  using (
    bucket_id = 'collection-cutouts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
