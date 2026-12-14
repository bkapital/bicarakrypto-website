-- Sync the current Malaysia-date Bybit snapshot every five minutes.
-- Uses existing Vault values shared with the Gate activity cron.
do $$
begin
  if exists (select 1 from pg_extension where extname='pg_cron')
     and exists (select 1 from pg_extension where extname='pg_net')
     and exists (select 1 from pg_extension where extname='supabase_vault') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'bybit-sync-activity';

    perform cron.schedule('bybit-sync-activity', '*/5 * * * *', $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='affiliate_project_url' limit 1)
          || '/functions/v1/bybit-sync-cron',
        headers := jsonb_build_object(
          'content-type', 'application/json',
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name='affiliate_cron_secret' limit 1)
        ),
        body := '{}'::jsonb
      ) where exists(select 1 from vault.decrypted_secrets where name='affiliate_project_url')
        and exists(select 1 from vault.decrypted_secrets where name='affiliate_cron_secret');
    $job$);
  end if;
end $$;
