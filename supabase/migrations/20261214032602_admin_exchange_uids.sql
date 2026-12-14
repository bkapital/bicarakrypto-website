create or replace function public.admin_list_student_exchange_uids()
returns table (
  student_id uuid,
  platform text,
  uid text
)
language sql
stable
security definer
set search_path = ''
as $$
  select pa.student_id, pa.platform::text, pa.account_ref::text
  from public.platform_accounts pa
  where lower(coalesce(auth.jwt() ->> 'email', '')) = 'bicarakapital2026@gmail.com'
  order by pa.student_id, pa.platform;
$$;

revoke all on function public.admin_list_student_exchange_uids() from public, anon;
grant execute on function public.admin_list_student_exchange_uids() to authenticated;
