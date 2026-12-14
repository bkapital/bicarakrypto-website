-- Allow authenticated administrators to publish portal content.
grant insert on public.content_posts to authenticated;

drop policy if exists content_posts_admin_insert on public.content_posts;
create policy content_posts_admin_insert
  on public.content_posts
  for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'bicarakapital2026@gmail.com');

drop policy if exists content_posts_admin_insert_lock on public.content_posts;
create policy content_posts_admin_insert_lock
  on public.content_posts
  as restrictive
  for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'bicarakapital2026@gmail.com');
