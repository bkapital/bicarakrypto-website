-- Encrypted student Gate API credentials for the KITA pilot. Safe to re-run.
begin;

create table if not exists public.gate_api_credentials (
  student_id uuid primary key references public.students(id) on delete cascade,
  gate_uid text not null,
  ciphertext text not null,
  iv text not null,
  connected_at timestamptz not null default now(),
  renew_by timestamptz not null,
  last_verified_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gate_api_credentials_renew_by_idx
  on public.gate_api_credentials(renew_by);

alter table public.gate_api_credentials enable row level security;
alter table public.gate_api_credentials force row level security;

revoke all on public.gate_api_credentials from anon, authenticated;
grant all on public.gate_api_credentials to service_role;

commit;
