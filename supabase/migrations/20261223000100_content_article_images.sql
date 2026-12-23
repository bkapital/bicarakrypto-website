-- Private image storage for article media. Students may read published media;
-- only the portal administrator may upload new objects.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'content',
  'content',
  false,
  8388608,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists content_media_authenticated_read on storage.objects;
create policy content_media_authenticated_read
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'content'
    and exists (
      select 1
      from public.content_posts as post
      where post.media @> jsonb_build_array(
        jsonb_build_object('type', 'image', 'path', name)
      )
    )
  );

drop policy if exists content_media_admin_upload on storage.objects;
create policy content_media_admin_upload
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'content'
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'bicarakapital2026@gmail.com'
  );
