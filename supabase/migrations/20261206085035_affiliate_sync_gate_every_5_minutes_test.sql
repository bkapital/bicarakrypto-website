-- Temporary Gate pilot polling: refresh today's Malaysia-date activity every 5 minutes.
-- This targets Gate only. Restore the daily schedule after the staging test.
do $$
declare old_job record;
begin
  for old_job in
    select jobid from cron.job where jobname = 'affiliate-sync-activity'
  loop
    perform cron.unschedule(old_job.jobid);
  end loop;

  perform cron.schedule('affiliate-sync-activity', '*/5 * * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='affiliate_project_url' limit 1)
        || '/functions/v1/affiliate-sync?mode=activity&platform=gateio',
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name='affiliate_cron_secret' limit 1)
      ),
      body := jsonb_build_object(
        'from', ((now() at time zone 'Asia/Kuala_Lumpur')::date)::text,
        'to', ((now() at time zone 'Asia/Kuala_Lumpur')::date)::text
      )
    ) where exists(select 1 from vault.decrypted_secrets where name='affiliate_project_url')
      and exists(select 1 from vault.decrypted_secrets where name='affiliate_cron_secret');
  $job$);
end $$;

-- To restore the regular previous-day sync later, unschedule this job and recreate it
-- with cron.schedule('affiliate-sync-activity', '0 4 * * *', ... body := '{}'::jsonb).
