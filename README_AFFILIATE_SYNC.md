# KITA exchange UID linking and daily sync (backend draft)

This backend stores submitted exchange identifiers, checks referral status, and records daily affiliate data for the later portal journal. No trade or withdrawal endpoints are used. Students must use read-only exchange credentials where credentials are needed; these affiliate endpoints use the platform owner's affiliate keys.

## Deploy and configure

1. In Supabase, confirm the project is Bicara Krypto (`mkggaqvvyascimolhmdp`). Run the SQL in `supabase/migrations/20261203000100_affiliate_sync.sql` only after reviewing/approving it.
2. Add Edge Function secrets in Supabase **Project Settings → Edge Functions → Secrets**. Use the exact names: `FORM_WEBHOOK_SECRET`, `AFFILIATE_INTERNAL_SECRET`, `AFFILIATE_CRON_SECRET`, `BYBIT_AFF_KEY`, `BYBIT_AFF_SECRET`, `BITGET_AFF_KEY`, `BITGET_AFF_SECRET`, `BITGET_AFF_PASSPHRASE`, `GATE_PARTNER_KEY`, `GATE_PARTNER_SECRET`, `MEXC_AFF_KEY`, `MEXC_AFF_SECRET`. Do not put secrets in the repository, browser, Apps Script source, or logs. `AFFILIATE_INTERNAL_SECRET` is an additional shared secret used only for intake-to-verification calls; set it to a long random value.
3. Deploy `uid-intake`, `affiliate-verify`, and `affiliate-sync` to the Bicara Krypto project. The functions use custom secret headers, so their Supabase JWT verification is disabled in `supabase/config.toml`; requests without the matching secret are rejected.
4. For the SQL cron jobs, add two secrets to Supabase Vault (the database Vault, separate from Edge Function secrets): `affiliate_project_url` = the project URL, and `affiliate_cron_secret` = the exact same value as the Edge Function `AFFILIATE_CRON_SECRET`. The schedules are 00:05 Malaysia time for Bitget balance, 12:00 Malaysia time for activity, and 12:10 Malaysia time for referral rechecks. If `pg_cron`, `pg_net`, or Vault were not enabled when the migration ran, the migration skips scheduling; enable those extensions and re-run the migration after review.
5. In the Google Form response spreadsheet, open **Extensions → Apps Script** and paste `apps-script/form_to_supabase.gs`. In **Project Settings → Script Properties**, set `FORM_WEBHOOK_URL` to `https://<project-ref>.supabase.co/functions/v1/uid-intake` and `FORM_WEBHOOK_SECRET` to the same value you set in Supabase. Add an installable trigger for `onFormSubmit`, event source **From spreadsheet**, event type **On form submit**.
6. After checking the columns and testing with a response you own, run `sendAllExistingResponses()` once to forward prior submissions. It can be run again; matching student/platform rows are upserted. Unmatched responses remain in the admin-only queue.

## Admin queries

```sql
select platform, status, count(*)
from public.platform_accounts
group by platform, status
order by platform, status;
```

```sql
select created_at, gmail, name
from public.uid_submissions_unmatched
order by created_at desc;
```

## Manual first sync and backfill

Use an authenticated terminal request with `x-cron-secret` to run `affiliate-sync`. For a single previous day, POST `{}` to `...?mode=activity`. To backfill, POST `{"from":"YYYY-MM-DD","to":"YYYY-MM-DD"}`; the implementation accepts up to 90 days per request. Bitget's requested 90-day window is therefore covered; split longer requests into smaller date windows. For a balance snapshot, POST `{}` to `...?mode=balance`. Cron job requests are already configured to run in this form.

## Safe endpoint check

Set the relevant affiliate key and secret environment variables in your terminal, then run:

```sh
node scripts/test-affiliate-verify.mjs
```

It asks for an exchange and UID without echoing the UID. It prints only the exchange, HTTP result, whether a record was returned, and a count/date where exposed. It does not save credentials or print them. The helper is read-only. Use one UID from your own affiliate list; a made-up UID may produce a no-record response.

## Data behavior and limits

- `public.exchange_daily` contains Malaysia calendar dates. Unknown values remain SQL `NULL`; raw fields are reduced to counts/currency hints, not full account responses.
- Students can read only rows linked to their own `platform_accounts`; admins can read all. Unmatched submissions and sync logs are admin-only. Edge Functions write using the server service key.
- No student exchange API keys are collected here. The UID is only an account reference for affiliate lookup.
- Endpoint field names and signing behavior were wired from the supplied endpoint list and the existing feasibility research. This repository run did not have affiliate credentials, so no live affiliate call, UID match, real daily history comparison, or form submission was performed. In particular, the Bitget balance currency is not confirmed by a real response. The first private run must confirm response shapes and currency before relying on populated values.
- This implementation currently stores Bitget snapshot balances only. Other exchanges do not expose historical balance snapshots through the supplied affiliate calls, so journal balances cannot be reconstructed for past dates. Scheduled snapshots can only build history from deployment onward. Deposits/withdrawals are stored only where the affiliate endpoints expose them; the Bybit daily adapter stores aggregate deposit fields in `raw` when present.
- Activity adapters accept the documented date range parameters from the supplied brief. Verify the exact date field names and one returned payload against each affiliate account before enabling production schedules. A platform error is recorded as a short, redacted message in `sync_log`.
- The existing `platform_accounts` global unique constraint on `(platform, account_ref)` prevents duplicate ownership. If a submitted UID is already assigned, intake records a review note on the existing row and does not reassign it.
- No coach access is granted by these policies. A later portal feature needs an explicit student-approved coach relationship and an RLS policy before coach journal access.

## Later portal UI

Show a student's own `platform_accounts` rows (`platform`, `account_ref` masked, `status`, `registered_at`, `kyc`, `last_checked_at`, `note`) and `exchange_daily` rows (`day`, balances, deposits, withdrawals, volumes, fee, traded). Never show raw payloads, secrets, or another student's data. Admin tooling can review `uid_submissions_unmatched` and `sync_log`.
