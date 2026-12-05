-- Affiliate UID intake and daily journal data. Safe to re-run.
begin;

alter table public.platform_accounts
  add column if not exists status text not null default 'pending',
  add column if not exists registered_at timestamptz,
  add column if not exists kyc text,
  add column if not exists last_checked_at timestamptz,
  add column if not exists note text;

-- Preserve legacy rows and platform values (including fomo) while allowing requested venues.
update public.platform_accounts set status = case when verified then 'verified' else 'pending' end
where status = 'pending' and verified;
alter table public.platform_accounts drop constraint if exists platform_accounts_platform_check;
alter table public.platform_accounts add constraint platform_accounts_platform_check
  check (platform in ('bybit','bitget','gateio','mexc','hata','hyperliquid','other','fomo'));
alter table public.platform_accounts drop constraint if exists platform_accounts_status_check;
alter table public.platform_accounts add constraint platform_accounts_status_check
  check (status in ('pending','verified','not_referral','invalid','manual'));

create table if not exists public.uid_submissions_unmatched (
  id uuid primary key default gen_random_uuid(),
  gmail text not null,
  name text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists public.exchange_daily (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  account_ref text not null,
  day date not null,
  balance_usdt numeric,
  balance_at timestamptz,
  deposit_usdt numeric,
  withdraw_usdt numeric,
  volume_spot numeric,
  volume_futures numeric,
  fee_paid numeric,
  traded boolean,
  raw jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint exchange_daily_platform_day_key unique(platform, account_ref, day)
);
create table if not exists public.sync_log (
  id bigint generated always as identity primary key,
  run_at timestamptz not null default now(),
  platform text not null,
  ok boolean not null,
  message text not null
);

create index if not exists exchange_daily_account_day_idx on public.exchange_daily(platform,account_ref,day desc);
create index if not exists uid_submissions_unmatched_created_idx on public.uid_submissions_unmatched(created_at desc);
create index if not exists platform_accounts_status_checked_idx on public.platform_accounts(status,last_checked_at);
drop trigger if exists exchange_daily_set_updated_at on public.exchange_daily;
create trigger exchange_daily_set_updated_at before update on public.exchange_daily
  for each row execute function public.set_updated_at();

alter table public.uid_submissions_unmatched enable row level security;
alter table public.exchange_daily enable row level security;
alter table public.sync_log enable row level security;
alter table public.uid_submissions_unmatched force row level security;
alter table public.exchange_daily force row level security;
alter table public.sync_log force row level security;

drop policy if exists uid_unmatched_admin_read on public.uid_submissions_unmatched;
create policy uid_unmatched_admin_read on public.uid_submissions_unmatched for select to authenticated using ((select public.is_admin()));
drop policy if exists exchange_daily_owner_read on public.exchange_daily;
create policy exchange_daily_owner_read on public.exchange_daily for select to authenticated using (
  (select public.is_admin()) or exists (
    select 1 from public.platform_accounts pa
    where pa.student_id = (select public.my_student_id())
      and pa.platform = exchange_daily.platform and pa.account_ref = exchange_daily.account_ref
  )
);
drop policy if exists sync_log_admin_read on public.sync_log;
create policy sync_log_admin_read on public.sync_log for select to authenticated using ((select public.is_admin()));

grant select on public.exchange_daily, public.uid_submissions_unmatched, public.sync_log to authenticated;
grant select, insert, update, delete on public.platform_accounts to authenticated;
grant all on public.exchange_daily, public.uid_submissions_unmatched, public.sync_log to service_role;

-- Cron jobs use Vault values named affiliate_project_url and affiliate_cron_secret.
-- Populate them in Supabase Vault after deploying; without them these jobs safely do nothing.
do $$ begin
  if exists (select 1 from pg_extension where extname='pg_cron')
     and exists (select 1 from pg_extension where extname='pg_net')
     and exists (select 1 from pg_extension where extname='supabase_vault') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('affiliate-sync-balance','affiliate-sync-activity','affiliate-verify-daily');
    perform cron.schedule('affiliate-sync-balance','5 16 * * *', $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='affiliate_project_url' limit 1) || '/functions/v1/affiliate-sync?mode=balance',
        headers := jsonb_build_object('content-type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='affiliate_cron_secret' limit 1)),
        body := '{}'::jsonb
      ) where exists(select 1 from vault.decrypted_secrets where name='affiliate_project_url')
        and exists(select 1 from vault.decrypted_secrets where name='affiliate_cron_secret');
    $job$);
    perform cron.schedule('affiliate-sync-activity','0 4 * * *', $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='affiliate_project_url' limit 1) || '/functions/v1/affiliate-sync?mode=activity',
        headers := jsonb_build_object('content-type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='affiliate_cron_secret' limit 1)),
        body := '{}'::jsonb
      ) where exists(select 1 from vault.decrypted_secrets where name='affiliate_project_url')
        and exists(select 1 from vault.decrypted_secrets where name='affiliate_cron_secret');
    $job$);
    perform cron.schedule('affiliate-verify-daily','10 4 * * *', $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='affiliate_project_url' limit 1) || '/functions/v1/affiliate-verify',
        headers := jsonb_build_object('content-type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='affiliate_cron_secret' limit 1)),
        body := '{}'::jsonb
      ) where exists(select 1 from vault.decrypted_secrets where name='affiliate_project_url')
        and exists(select 1 from vault.decrypted_secrets where name='affiliate_cron_secret');
    $job$);
  end if;
end $$;

commit;
