begin;

create or replace function public.is_portal_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'bicarakapital2026@gmail.com';
$$;

revoke all on function public.is_portal_admin() from public, anon;
grant execute on function public.is_portal_admin() to authenticated;

grant insert on public.content_posts to authenticated;
grant select on public.content_posts to authenticated;
drop policy if exists content_posts_admin_insert on public.content_posts;
create policy content_posts_admin_insert
  on public.content_posts
  for insert
  to authenticated
  with check ((select public.is_portal_admin()));
drop policy if exists content_posts_admin_insert_lock on public.content_posts;
create policy content_posts_admin_insert_lock
  on public.content_posts
  as restrictive
  for insert
  to authenticated
  with check ((select public.is_portal_admin()));
drop policy if exists content_posts_admin_select on public.content_posts;
create policy content_posts_admin_select
  on public.content_posts
  for select
  to authenticated
  using ((select public.is_portal_admin()));

create table if not exists public.student_journal_snapshots (
  student_id uuid not null references public.students(id) on delete cascade,
  journal_id text not null,
  journal_name text not null,
  exchange text not null default 'gate' check (exchange in ('gate','bybit')),
  market text not null check (market in ('spot','futures')),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (student_id, journal_id)
);
create index if not exists student_journal_snapshots_updated_idx
  on public.student_journal_snapshots (updated_at desc);

create or replace function public.touch_student_journal_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists student_journal_snapshots_set_updated_at on public.student_journal_snapshots;
create trigger student_journal_snapshots_set_updated_at
  before update on public.student_journal_snapshots
  for each row execute function public.touch_student_journal_updated_at();

alter table public.student_journal_snapshots enable row level security;
alter table public.student_journal_snapshots force row level security;
revoke all on public.student_journal_snapshots from anon, authenticated;
grant select, insert, update on public.student_journal_snapshots to authenticated;
grant select on public.students to authenticated;

drop policy if exists students_portal_admin_read on public.students;
create policy students_portal_admin_read
  on public.students for select to authenticated
  using ((select public.is_portal_admin()));

drop policy if exists student_journal_snapshots_read on public.student_journal_snapshots;
create policy student_journal_snapshots_read
  on public.student_journal_snapshots for select to authenticated
  using (student_id = (select public.my_student_id()) or (select public.is_portal_admin()));

drop policy if exists student_journal_snapshots_insert on public.student_journal_snapshots;
create policy student_journal_snapshots_insert
  on public.student_journal_snapshots for insert to authenticated
  with check (student_id = (select public.my_student_id()));

drop policy if exists student_journal_snapshots_update on public.student_journal_snapshots;
create policy student_journal_snapshots_update
  on public.student_journal_snapshots for update to authenticated
  using (student_id = (select public.my_student_id()))
  with check (student_id = (select public.my_student_id()));

create or replace function public.admin_list_student_journals()
returns table (
  student_id uuid,
  student_name text,
  student_email text,
  journal_id text,
  journal_name text,
  exchange text,
  market text,
  data jsonb,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select js.student_id, st.full_name::text, st.email::text, js.journal_id,
    js.journal_name, js.exchange, js.market, js.data, js.updated_at
  from public.student_journal_snapshots js
  join public.students st on st.id = js.student_id
  order by js.updated_at desc;
$$;

revoke all on function public.admin_list_student_journals() from public, anon;
grant execute on function public.admin_list_student_journals() to authenticated;

commit;
