-- Allow the portal administrator to delete a post and clean up its images.
grant delete on public.content_posts to authenticated;

drop policy if exists content_posts_admin_delete on public.content_posts;
create policy content_posts_admin_delete
  on public.content_posts
  for delete
  to authenticated
  using ((select public.is_portal_admin()));

-- Storage remove() requires SELECT and DELETE access. Admin read access lets
-- the administrator clean up images after the post row has been deleted.
drop policy if exists content_media_admin_read on storage.objects;
create policy content_media_admin_read
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'content'
    and (select public.is_portal_admin())
  );

drop policy if exists content_media_admin_delete on storage.objects;
create policy content_media_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'content'
    and (select public.is_portal_admin())
  );
